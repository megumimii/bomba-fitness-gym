import { hashPasswordLocal } from '../utils/passwordGen.js';

export function getTodayDateKey(date = new Date()) {
  const manila = new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Manila' }));
  const y = manila.getFullYear();
  const m = String(manila.getMonth() + 1).padStart(2, '0');
  const d = String(manila.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialSeedData() {
  const now = new Date().toISOString();
  const todayKey = getTodayDateKey();
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const fortyMinsAgo = new Date(Date.now() - 40 * 60 * 1000).toISOString();

  const users = {
    'admin-bomba-01': {
      uid: 'admin-bomba-01',
      role: 'ADMIN',
      username: 'bomba_admin',
      email: 'admin@bombafitnessgym.com',
      fullName: 'Bomba Head Admin',
      phone: '+63 917 000 0001',
      accountStatus: 'ACTIVE',
      mustChangePassword: false,
      attendanceStatus: 'OUTSIDE',
      currentSessionId: null,
      lastAttendanceActionAt: null,
      qrTokenVersion: 1,
      totalVisits: 0,
      membership: null,
      passwordHash: hashPasswordLocal('Admin@Bomba2026!'),
      createdAt: now,
      createdBy: 'SYSTEM',
      updatedAt: now
    },
    'attendant-bomba-01': {
      uid: 'attendant-bomba-01',
      role: 'ATTENDANT',
      username: 'desk_attendant',
      email: 'desk@bombafitnessgym.com',
      fullName: 'Marco Santos',
      phone: '+63 917 000 0002',
      accountStatus: 'ACTIVE',
      mustChangePassword: false,
      attendanceStatus: 'OUTSIDE',
      currentSessionId: null,
      lastAttendanceActionAt: null,
      qrTokenVersion: 1,
      totalVisits: 0,
      membership: null,
      passwordHash: hashPasswordLocal('Attendant@Bomba2026!'),
      createdAt: now,
      createdBy: 'admin-bomba-01',
      updatedAt: now
    },
    'client-bomba-01': {
      uid: 'client-bomba-01',
      role: 'CLIENT',
      username: 'juan_lifter',
      email: 'juan@example.com',
      fullName: 'Juan Dela Cruz',
      phone: '+63 917 555 1010',
      accountStatus: 'ACTIVE',
      mustChangePassword: false,
      attendanceStatus: 'INSIDE',
      membershipType: 'MEMBER',
      currentSessionId: 'sess-seed-01',
      lastAttendanceActionAt: twoHoursAgo,
      qrTokenVersion: 1,
      totalVisits: 18,
      membership: null,
      passwordHash: hashPasswordLocal('Client@Bomba2026!'),
      createdAt: now,
      createdBy: 'admin-bomba-01',
      updatedAt: now
    },
    'client-bomba-02': {
      uid: 'client-bomba-02',
      role: 'CLIENT',
      username: 'carlo_bocaue',
      email: 'carlo@example.com',
      fullName: 'Carlo Mendoza',
      phone: '+63 918 444 2020',
      accountStatus: 'ACTIVE',
      mustChangePassword: false,
      attendanceStatus: 'OUTSIDE',
      membershipType: 'NON_MEMBER',
      currentSessionId: null,
      lastAttendanceActionAt: fortyMinsAgo,
      qrTokenVersion: 1,
      totalVisits: 11,
      membership: null,
      passwordHash: hashPasswordLocal('Client@Bomba2026!'),
      createdAt: now,
      createdBy: 'admin-bomba-01',
      updatedAt: now
    }
  };

  const attendanceSessions = {
    'sess-seed-01': {
      id: 'sess-seed-01',
      clientId: 'client-bomba-01',
      clientName: 'Juan Dela Cruz',
      clientUsername: 'juan_lifter',
      membershipType: 'MEMBER',
      status: 'INSIDE',
      dateKey: todayKey,
      checkInAt: twoHoursAgo,
      checkInBy: 'attendant-bomba-01',
      checkInMethod: 'QR',
      checkOutAt: null,
      checkOutBy: null,
      checkOutMethod: null,
      durationMinutes: null
    },
    'sess-seed-02': {
      id: 'sess-seed-02',
      clientId: 'client-bomba-02',
      clientName: 'Carlo Mendoza',
      clientUsername: 'carlo_bocaue',
      membershipType: 'NON_MEMBER',
      status: 'COMPLETED',
      dateKey: todayKey,
      checkInAt: twoHoursAgo,
      checkInBy: 'attendant-bomba-01',
      checkInMethod: 'MANUAL',
      checkOutAt: fortyMinsAgo,
      checkOutBy: 'attendant-bomba-01',
      checkOutMethod: 'MANUAL',
      durationMinutes: 80
    }
  };

  const gymStats = {
    live: {
      currentOccupancy: 1,
      todayCheckIns: 2,
      todayCheckOuts: 1,
      peakOccupancyToday: 2,
      currentDateKey: todayKey,
      updatedAt: now
    }
  };

  const coaches = {
    'coach-01': {
      id: 'coach-01',
      fullName: 'Coach Rafael Reyes',
      title: 'Head Strength & Conditioning Coach',
      specialties: ['Powerlifting', 'Barbell Mechanics', 'Strength Programming'],
      bio: 'Competitive strength athlete focused on compound barbell progression, proper bracing, and injury-resilient lifting.',
      imageUrl: '/assets/bomba-hero.jpg',
      displayOrder: 1,
      isArchived: false,
      createdAt: now,
      updatedAt: now
    },
    'coach-02': {
      id: 'coach-02',
      fullName: 'Coach Miguel Villanueva',
      title: 'Hypertrophy & Physique Coach',
      specialties: ['Bodybuilding', 'Hypertrophy', 'Body Recomposition'],
      bio: 'Specializes in structured hypertrophy splits, controlled tempo training, and sustainable nutrition habits for everyday lifters.',
      imageUrl: '',
      displayOrder: 2,
      isArchived: false,
      createdAt: now,
      updatedAt: now
    },
    'coach-03': {
      id: 'coach-03',
      fullName: 'Coach Alyssa Navarro',
      title: 'Functional Fitness & Mobility Coach',
      specialties: ['Athletic Conditioning', 'Core Stability', 'Beginner Onboarding'],
      bio: 'Guides first-time gym members through foundational movement patterns, kettlebell conditioning, and confident floor routines.',
      imageUrl: '',
      displayOrder: 3,
      isArchived: false,
      createdAt: now,
      updatedAt: now
    }
  };

  const equipment = {
    'eq-01': {
      id: 'eq-01',
      name: 'Competition Power Rack & Deadlift Platform',
      category: 'FREE WEIGHTS',
      description: 'Heavy-gauge steel power rack paired with Olympic bumper plates and calibrated barbell station.',
      imageUrl: '',
      status: 'AVAILABLE',
      notes: 'Safety pins and J-cups inspected weekly.',
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'eq-02': {
      id: 'eq-02',
      name: 'Plate-Loaded Chest & Incline Press',
      category: 'STRENGTH MACHINES',
      description: 'Iso-lateral converging chest press built for heavy pressing without shoulder strain.',
      imageUrl: '',
      status: 'AVAILABLE',
      notes: 'Bearings lubricated.',
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'eq-03': {
      id: 'eq-03',
      name: 'Dual Adjustable Cable Crossover',
      category: 'CABLES',
      description: 'Dual 100kg weight stacks with lat pulldown, tricep rope, and single-handle attachments.',
      imageUrl: '',
      status: 'UNDER_MAINTENANCE',
      notes: 'Right-side pulley cable replacement scheduled; left stack remains operational.',
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'eq-04': {
      id: 'eq-04',
      name: 'Urethane Dumbbell Rack (2.5kg – 50kg)',
      category: 'FREE WEIGHTS',
      description: 'Full commercial dumbbell run with knurled chrome handles and three adjustable incline benches.',
      imageUrl: '',
      status: 'AVAILABLE',
      notes: 'Keep pairs racked in order after use.',
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'eq-05': {
      id: 'eq-05',
      name: '45-Degree Linear Leg Press',
      category: 'STRENGTH MACHINES',
      description: 'Heavy-duty sled leg press with diamond-plate foot platform and dual safety stops.',
      imageUrl: '',
      status: 'AVAILABLE',
      notes: 'Guide rails cleaned daily.',
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'eq-06': {
      id: 'eq-06',
      name: 'Commercial Assault Air Bike & Treadmill',
      category: 'CARDIO',
      description: 'High-output conditioning station for warmups, HIIT intervals, and endurance finishers.',
      imageUrl: '',
      status: 'AVAILABLE',
      notes: 'Belt tension verified.',
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    }
  };

  const equipmentLogs = {
    'eqlog-01': {
      id: 'eqlog-01',
      equipmentId: 'eq-03',
      equipmentName: 'Dual Adjustable Cable Crossover',
      previousStatus: 'AVAILABLE',
      newStatus: 'UNDER_MAINTENANCE',
      maintenanceNotes: 'Noticed fraying on right pulley cable during morning inspection. Replacement cable ordered.',
      performedByUid: 'admin-bomba-01',
      performedByName: 'Bomba Head Admin',
      createdAt: now
    }
  };

  const products = {
    'prod-01': {
      id: 'prod-01',
      name: 'Summit Mineral Water (500ml)',
      category: 'WATER',
      description: 'Chilled purified drinking water available at the front counter.',
      imageUrl: '',
      pricePhp: 20,
      currentStock: 48,
      lowStockThreshold: 12,
      status: 'AVAILABLE',
      isPublic: true,
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'prod-02': {
      id: 'prod-02',
      name: 'Cobra Energy Drink (350ml)',
      category: 'DRINKS',
      description: 'Ice-cold B-vitamin energy drink for intense training sessions.',
      imageUrl: '',
      pricePhp: 35,
      currentStock: 8,
      lowStockThreshold: 10,
      status: 'AVAILABLE',
      isPublic: true,
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'prod-03': {
      id: 'prod-03',
      name: 'Whey Isolate Single-Scoop Shake',
      category: 'SUPPLEMENTS',
      description: '25g fast-digesting protein mixed fresh post-workout at the counter.',
      imageUrl: '',
      pricePhp: 75,
      currentStock: 24,
      lowStockThreshold: 8,
      status: 'AVAILABLE',
      isPublic: true,
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'prod-04': {
      id: 'prod-04',
      name: 'Pre-Workout Shot Serving',
      category: 'SUPPLEMENTS',
      description: 'High-focus beta-alanine and caffeine serving before heavy compound days.',
      imageUrl: '',
      pricePhp: 60,
      currentStock: 18,
      lowStockThreshold: 6,
      status: 'AVAILABLE',
      isPublic: true,
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    },
    'prod-05': {
      id: 'prod-05',
      name: 'Bomba Heavy Cotton Lifting Tee',
      category: 'MERCHANDISE',
      description: 'Black & gold Bomba Fitness Gym training shirt (Sizes S – XL).',
      imageUrl: '',
      pricePhp: 450,
      currentStock: 14,
      lowStockThreshold: 4,
      status: 'AVAILABLE',
      isPublic: true,
      isArchived: false,
      dateAdded: now,
      updatedAt: now
    }
  };

  const inventoryLogs = {
    'invlog-01': {
      id: 'invlog-01',
      productId: 'prod-01',
      productName: 'Summit Mineral Water (500ml)',
      actionType: 'ADDITION',
      quantityDelta: 48,
      previousStock: 0,
      newStock: 48,
      reason: 'Initial counter stock delivery',
      performedByUid: 'admin-bomba-01',
      performedByName: 'Bomba Head Admin',
      createdAt: now
    }
  };

  const announcements = {
    'ann-01': {
      id: 'ann-01',
      title: 'Bomba Fitness Gym Now Live With Digital QR Check-In',
      category: 'GENERAL',
      summary: 'Faster floor entry and live gym occupancy tracking are now active for all Turo, Bocaue members.',
      content: 'Ask our front-desk attendant to generate your registration QR code or log in to your Client Portal to view your personal attendance QR pass and check live gym capacity before heading in.',
      imageUrl: '',
      isPublished: true,
      isArchived: false,
      publishedAt: now,
      eventDate: null,
      createdByUid: 'admin-bomba-01',
      createdAt: now,
      updatedAt: now
    },
    'ann-02': {
      id: 'ann-02',
      title: 'Saturday Squat & Deadlift Community Clinic',
      category: 'EVENT',
      summary: 'Free form check and bracing clinic with Coach Rafael every last Saturday of the month.',
      content: 'Open to all Day Pass and regular lifters at Bomba Fitness Gym, Turo, Bocaue, Bulacan. Bring flat shoes, lifting belt if you have one, and be on the floor by 4:00 PM.',
      imageUrl: '',
      isPublished: true,
      isArchived: false,
      publishedAt: now,
      eventDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      createdByUid: 'admin-bomba-01',
      createdAt: now,
      updatedAt: now
    },
    'ann-03': {
      id: 'ann-03',
      title: 'Cable Crossover Maintenance Advisory',
      category: 'EQUIPMENT',
      summary: 'Right pulley stack is scheduled for cable replacement; left stack remains open.',
      content: 'Our maintenance team is replacing the right-side pulley cable on the Dual Adjustable Cable Crossover to keep lifts smooth and safe.',
      imageUrl: '',
      isPublished: true,
      isArchived: false,
      publishedAt: now,
      eventDate: null,
      createdByUid: 'admin-bomba-01',
      createdAt: now,
      updatedAt: now
    }
  };

  const auditLogs = {
    'audit-01': {
      id: 'audit-01',
      category: 'SYSTEM',
      action: 'SYSTEM_INITIALIZED',
      actorUid: 'SYSTEM',
      actorName: 'System Seed',
      actorRole: 'ADMIN',
      targetId: 'gymStats/live',
      targetLabel: 'Bomba Fitness Gym',
      metadata: { location: 'Turo, Bocaue, Bulacan' },
      createdAt: now
    }
  };

  return {
    users,
    attendanceSessions,
    gymStats,
    registrationTokens: {},
    coaches,
    equipment,
    equipmentLogs,
    products,
    inventoryLogs,
    announcements,
    auditLogs
  };
}
