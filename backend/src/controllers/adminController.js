import User from '../models/User.js';
import Doctor, { defaultSchedule } from '../models/Doctor.js';
import Appointment from '../models/Appointment.js';
import Specialization from '../models/Specialization.js';
import Prescription from '../models/Prescription.js';
import MedicalRecord from '../models/MedicalRecord.js';
import Notification from '../models/Notification.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { escapeRegex, getPage, paginated } from '../utils/helpers.js';
import { notify } from '../services/notificationService.js';
import { doctorPopulate, applyDoctorFields } from './doctorController.js';

// ---------- analytics ----------
export const stats = asyncHandler(async (req, res) => {
  const [patients, doctors, pendingDoctors, appointments, byStatus, bySpec, monthlyRaw] = await Promise.all([
    User.countDocuments({ role: 'patient' }),
    Doctor.countDocuments({ verificationStatus: 'approved' }),
    Doctor.countDocuments({ verificationStatus: 'pending' }),
    Appointment.countDocuments(),
    Appointment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Doctor.aggregate([
      { $lookup: { from: 'specializations', localField: 'specialization', foreignField: '_id', as: 's' } },
      { $unwind: '$s' },
      { $group: { _id: '$s.name', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Appointment.aggregate([
      { $group: { _id: { $substrCP: ['$date', 0, 7] }, count: { $sum: 1 } } },
    ]),
  ]);

  // last 6 months, zero filled
  const monthly = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthly.push({ month: d.toLocaleString('en', { month: 'short' }), count: monthlyRaw.find((m) => m._id === key)?.count || 0 });
  }

  const statusMap = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  const recent = await Appointment.find().sort('-createdAt').limit(6)
    .populate('patient', 'name').populate({ path: 'doctor', populate: { path: 'user', select: 'name' } });

  res.json({
    data: {
      patients, doctors, pendingDoctors, appointments,
      byStatus: ['pending', 'confirmed', 'completed', 'cancelled', 'rejected'].map((s) => ({ status: s, count: statusMap[s] || 0 })),
      bySpecialization: bySpec.map((s) => ({ name: s._id, count: s.count })),
      monthly, recent,
    },
  });
});

// ---------- users / patients ----------
export const listUsers = asyncHandler(async (req, res) => {
  const { role, search } = req.query;
  const pg = getPage(req, 10);
  const filter = {};
  if (role) filter.role = role;
  if (search) {
    const re = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: re }, { email: re }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort('-createdAt').skip(pg.skip).limit(pg.limit),
    User.countDocuments(filter),
  ]);
  res.json(paginated(users, total, pg));
});

export const setUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (String(user._id) === String(req.user._id)) throw new AppError('You cannot deactivate yourself', 400);
  user.isActive = Boolean(req.body.isActive);
  if (!user.isActive) user.refreshTokenHash = undefined;
  await user.save({ validateBeforeSave: false });
  res.json({ data: user, message: user.isActive ? 'User activated' : 'User deactivated' });
});

async function removeUserCascade(user) {
  if (user.role === 'doctor') {
    const doctor = await Doctor.findOne({ user: user._id });
    if (doctor) {
      await Appointment.updateMany(
        { doctor: doctor._id, status: { $in: ['pending', 'confirmed'] } },
        { status: 'cancelled', statusNote: 'Doctor account removed' }
      );
      await doctor.deleteOne();
    }
  }
  if (user.role === 'patient') {
    await Appointment.updateMany({ patient: user._id, status: { $in: ['pending', 'confirmed'] } }, { status: 'cancelled', statusNote: 'Patient account removed' });
    await Promise.all([Prescription.deleteMany({ patient: user._id }), MedicalRecord.deleteMany({ patient: user._id })]);
  }
  await Notification.deleteMany({ user: user._id });
  await user.deleteOne();
}

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (String(user._id) === String(req.user._id)) throw new AppError('You cannot delete yourself', 400);
  if (user.role === 'admin') throw new AppError('Admin accounts cannot be deleted here', 403);
  await removeUserCascade(user);
  res.json({ message: 'User deleted' });
});

// ---------- doctors ----------
export const listDoctors = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const pg = getPage(req, 10);
  const filter = {};
  if (status) filter.verificationStatus = status;
  if (search) {
    const ids = await User.find({ role: 'doctor', name: new RegExp(escapeRegex(search), 'i') }).distinct('_id');
    filter.user = { $in: ids };
  }
  const [doctors, total] = await Promise.all([
    Doctor.find(filter).populate([...doctorPopulate]).sort('-createdAt').skip(pg.skip).limit(pg.limit),
    Doctor.countDocuments(filter),
  ]);
  res.json(paginated(doctors, total, pg));
});

export const createDoctor = asyncHandler(async (req, res) => {
  const { name, email, password, phone, specialization } = req.body;
  if (!(await Specialization.exists({ _id: specialization }))) throw new AppError('Invalid specialization', 400);
  if (await User.findOne({ email: email.toLowerCase() })) throw new AppError('Email is already registered', 409);
  const user = await User.create({ name, email, password, phone, role: 'doctor' });
  const doctor = new Doctor({ user: user._id, specialization, schedule: defaultSchedule(), verificationStatus: 'approved' });
  try {
    applyDoctorFields(doctor, req.body);
    await doctor.save();
  } catch (err) {
    await user.deleteOne();
    throw err;
  }
  res.status(201).json({ data: await doctor.populate(doctorPopulate), message: 'Doctor added' });
});

export const updateDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.id);
  if (!doctor) throw new AppError('Doctor not found', 404);
  const user = await User.findById(doctor.user);
  if (!user) throw new AppError('Associated user account not found', 404);
  if (req.body.specialization && !(await Specialization.exists({ _id: req.body.specialization }))) {
    throw new AppError('Invalid specialization', 400);
  }
  if (req.body.name) user.name = req.body.name;
  if (req.body.phone !== undefined) user.phone = req.body.phone;
  if (req.body.email && req.body.email.toLowerCase() !== user.email) {
    if (await User.findOne({ email: req.body.email.toLowerCase() })) throw new AppError('Email is already registered', 409);
    user.email = req.body.email;
  }
  applyDoctorFields(doctor, req.body);
  await Promise.all([user.validate(), doctor.validate()]);
  await Promise.all([user.save(), doctor.save()]);
  res.json({ data: await doctor.populate(doctorPopulate), message: 'Doctor updated' });
});

export const deleteDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.id);
  if (!doctor) throw new AppError('Doctor not found', 404);
  const user = await User.findById(doctor.user);
  if (user) {
    await removeUserCascade(user);
  } else {
    await Appointment.updateMany(
      { doctor: doctor._id, status: { $in: ['pending', 'confirmed'] } },
      { status: 'cancelled', statusNote: 'Doctor account removed' }
    );
    await doctor.deleteOne();
  }
  res.json({ message: 'Doctor deleted' });
});

export const verifyDoctor = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const doctor = await Doctor.findById(req.params.id);
  if (!doctor) throw new AppError('Doctor not found', 404);
  doctor.verificationStatus = status;
  await doctor.save();
  if (status === 'approved' || status === 'rejected') {
    notify(
      doctor.user,
      status === 'approved' ? 'Profile verified' : 'Profile verification rejected',
      status === 'approved' ? 'Congratulations! Patients can now book appointments with you.' : 'Your verification was rejected. Please update your profile or contact support.',
      'verification',
      { email: true }
    );
  }
  res.json({ data: await doctor.populate(doctorPopulate), message: `Doctor ${status}` });
});

// ---------- appointments ----------
export const listAppointments = asyncHandler(async (req, res) => {
  const { status, date } = req.query;
  const pg = getPage(req, 10);
  const filter = {};
  if (status) filter.status = status;
  if (date) filter.date = date;
  const [data, total] = await Promise.all([
    Appointment.find(filter)
      .populate('patient', 'name email')
      .populate({ path: 'doctor', populate: [{ path: 'user', select: 'name' }, { path: 'specialization', select: 'name' }] })
      .sort('-date -time').skip(pg.skip).limit(pg.limit),
    Appointment.countDocuments(filter),
  ]);
  res.json(paginated(data, total, pg));
});
