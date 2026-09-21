import { Request, Response } from 'express'
import prisma from '../lib/prisma'
import { deleteUserCascade } from '../services/userDeletion.service'

const getStats = async (req: Request, res: Response) => {
  try {
    const [totalUsers, totalDonors, totalHospitals, totalRequests, totalMatches, pendingVerification, totalStaff] =
      await Promise.all([
        prisma.user.count(),
        prisma.donor.count(),
        prisma.hospital.count(),
        prisma.bloodRequest.count(),
        prisma.match.count(),
        prisma.hospital.count({ where: { verified: false } }),
        prisma.staff.count(),
      ])

    res.status(200).json({
      stats: {
        totalUsers,
        totalDonors,
        totalHospitals,
        totalRequests,
        totalMatches,
        pendingVerification,
        totalStaff,
      }
    })
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' })
  }
}

const getHospitals = async (req: Request, res: Response) => {
  try {
    const hospitals = await prisma.hospital.findMany({
      include: {
        user: true,
        requests: true,
      },
      orderBy: { verified: 'asc' }
    })
    res.status(200).json({ hospitals })
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' })
  }
}

const verifyHospital = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const hospital = await prisma.hospital.findUnique({ where: { id } })

    if (!hospital) {
      res.status(404).json({ message: 'Hospital not found' })
      return
    }

    const updated = await prisma.hospital.update({
      where: { id },
      data: { verified: !hospital.verified }
    })

    res.status(200).json({ message: 'Hospital verification updated', hospital: updated })
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' })
  }
}

const getUsers = async (req: Request, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        city: true,
        phone: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' }
    })
    res.status(200).json({ users })
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' })
  }
}

const getRequests = async (req: Request, res: Response) => {
  try {
    const requests = await prisma.bloodRequest.findMany({
      include: {
        hospital: { include: { user: true } },
        matches: true
      },
      orderBy: { createdAt: 'desc' }
    })
    res.status(200).json({ requests })
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' })
  }
}

const deleteHospital = async (req: Request, res: Response) => {
  try {
    const { id } = req.params as { id: string }

    // delete related data first
    await prisma.inventory.deleteMany({ where: { hospitalId: id } })
    await prisma.match.deleteMany({
      where: { request: { hospitalId: id } }
    })
    await prisma.bloodRequest.deleteMany({ where: { hospitalId: id } })
    await prisma.hospital.delete({ where: { id } })

    res.status(200).json({ message: 'Hospital deleted successfully' })
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' })
  }
}

const deleteUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params as { id: string }
    const adminUserId = req.user?.userId

    if (adminUserId && adminUserId === id) {
      res.status(400).json({ message: 'Admins cannot delete their own account from the admin console' })
      return
    }

    const user = await prisma.user.findUnique({ where: { id } })
    if (!user) {
      res.status(404).json({ message: 'User not found' })
      return
    }

    await deleteUserCascade(id)
    res.status(200).json({ message: 'User and all associated records deleted successfully' })
  } catch (error) {
    console.error('Admin delete user error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}

const updateUserRole = async (req: Request, res: Response) => {
  try {
    const adminId = req.user?.userId
    if (!adminId) return res.status(401).json({ message: 'Unauthorized' })

    const { id } = req.params as { id: string }
    const { role: newRole } = req.body

    // Safety restriction: only DONOR <-> STAFF transitions are permitted
    if (newRole !== 'STAFF' && newRole !== 'DONOR') {
      return res.status(400).json({
        message: 'Forbidden role transition. Only DONOR <-> STAFF transitions are permitted through this endpoint.'
      })
    }

    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: { staffProfile: true, donor: true }
    })

    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' })
    }

    if (targetUser.role === 'ADMIN' || targetUser.role === 'HOSPITAL') {
      return res.status(400).json({
        message: `Cannot modify accounts with role ${targetUser.role}. Only DONOR <-> STAFF transitions are permitted.`
      })
    }

    if (targetUser.role === newRole) {
      return res.status(400).json({ message: `User already has role ${newRole}` })
    }

    const oldRole = targetUser.role

    // Update user role
    const updatedUser = await prisma.user.update({
      where: { id },
      data: { role: newRole }
    })

    // If promoting to STAFF:
    if (newRole === 'STAFF') {
      if (targetUser.staffProfile) {
        await prisma.staff.update({
          where: { id: targetUser.staffProfile.id },
          data: {
            createdByAdminId: adminId,
            createdByHospitalId: null, // Provenance invariant: exactly one must be set
          }
        })
      } else {
        await prisma.staff.create({
          data: {
            userId: id,
            createdByAdminId: adminId,
            createdByHospitalId: null,
          }
        })
      }
    }

    // Log to RoleChangeLog
    const log = await prisma.roleChangeLog.create({
      data: {
        adminId,
        targetUserId: id,
        oldRole,
        newRole,
      }
    })

    res.status(200).json({
      message: `User role successfully updated from ${oldRole} to ${newRole}`,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
      },
      log
    })
  } catch (error) {
    console.error('Update user role error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}

const getStaffMembers = async (req: Request, res: Response) => {
  try {
    const staff = await prisma.staff.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            city: true,
            role: true,
            createdAt: true,
          }
        },
        createdByHospital: {
          select: {
            id: true,
            name: true,
            licenseNo: true,
            address: true,
          }
        },
        createdByAdmin: {
          select: {
            id: true,
            name: true,
            email: true,
          }
        },
        _count: {
          select: {
            registrations: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    const formatted = staff.map(s => ({
      id: s.id,
      userId: s.user.id,
      name: s.user.name,
      email: s.user.email,
      phone: s.user.phone,
      city: s.user.city,
      role: s.user.role,
      provenanceType: s.createdByHospitalId ? 'HOSPITAL' : 'ADMIN',
      hospital: s.createdByHospital,
      admin: s.createdByAdmin,
      isActive: s.isActive,
      totalDonorsRegistered: s._count.registrations,
      createdAt: s.createdAt,
    }))

    res.status(200).json({ staff: formatted })
  } catch (error) {
    console.error('Get staff members error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}

const getStaffDonorRegistrations = async (req: Request, res: Response) => {
  try {
    const { q, bloodGroup } = req.query
    const query = typeof q === 'string' ? q.trim().toLowerCase() : ''

    const registrations = await prisma.staffDonorRegistration.findMany({
      where: {
        ...(bloodGroup && typeof bloodGroup === 'string' && {
          donor: { bloodGroup: bloodGroup as any }
        }),
        ...(query && {
          OR: [
            { staff: { user: { name: { contains: query, mode: 'insensitive' } } } },
            { staff: { user: { email: { contains: query, mode: 'insensitive' } } } },
            { donor: { user: { name: { contains: query, mode: 'insensitive' } } } },
            { donor: { user: { email: { contains: query, mode: 'insensitive' } } } },
            { donor: { user: { city: { contains: query, mode: 'insensitive' } } } },
          ]
        })
      },
      include: {
        staff: {
          include: {
            user: { select: { id: true, name: true, email: true, phone: true } },
            createdByHospital: { select: { id: true, name: true } },
            createdByAdmin: { select: { id: true, name: true } },
          }
        },
        donor: {
          include: {
            user: { select: { id: true, name: true, email: true, phone: true, city: true } }
          }
        }
      },
      orderBy: { registeredAt: 'desc' }
    })

    res.status(200).json({ registrations })
  } catch (error) {
    console.error('Get staff donor registrations error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}

const getCandidateListAccessLogs = async (req: Request, res: Response) => {
  try {
    const logs = await prisma.candidateListAccess.findMany({
      include: {
        hospital: { select: { id: true, name: true, address: true, licenseNo: true } },
        donor: {
          include: {
            user: { select: { id: true, name: true, email: true, phone: true, city: true } }
          }
        },
        request: { select: { id: true, bloodGroup: true, urgency: true, status: true, createdAt: true } }
      },
      orderBy: { accessedAt: 'desc' },
      take: 200,
    })

    res.status(200).json({ logs })
  } catch (error) {
    console.error('Get candidate list access logs error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}

const getRoleChangeLogs = async (req: Request, res: Response) => {
  try {
    const logs = await prisma.roleChangeLog.findMany({
      include: {
        admin: { select: { id: true, name: true, email: true } },
        targetUser: { select: { id: true, name: true, email: true, phone: true, city: true } }
      },
      orderBy: { changedAt: 'desc' }
    })

    res.status(200).json({ logs })
  } catch (error) {
    console.error('Get role change logs error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}

const searchUsers = async (req: Request, res: Response) => {
  try {
    const { q, role } = req.query
    const query = typeof q === 'string' ? q.trim() : ''

    const whereClause: any = {}

    if (role && typeof role === 'string' && role !== 'ALL') {
      whereClause.role = role
    }

    if (query) {
      whereClause.OR = [
        { name: { contains: query, mode: 'insensitive' } },
        { email: { contains: query, mode: 'insensitive' } },
        { phone: { contains: query, mode: 'insensitive' } },
        { city: { contains: query, mode: 'insensitive' } },
      ]
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        city: true,
        createdAt: true,
        donor: {
          select: {
            id: true,
            bloodGroup: true,
            commitmentScore: true,
            isAvailable: true,
          }
        },
        staffProfile: {
          select: {
            id: true,
            isActive: true,
            createdByHospitalId: true,
            createdByAdminId: true,
            createdByHospital: { select: { id: true, name: true } },
            createdByAdmin: { select: { id: true, name: true } },
          }
        },
        hospital: {
          select: {
            id: true,
            name: true,
            verified: true,
            licenseNo: true,
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })

    res.status(200).json({ users })
  } catch (error) {
    console.error('Search users error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
}

export { 
  getStats, 
  getHospitals, 
  verifyHospital, 
  getUsers, 
  getRequests, 
  deleteHospital,
  deleteUser,
  updateUserRole,
  getStaffMembers,
  getStaffDonorRegistrations,
  getCandidateListAccessLogs,
  getRoleChangeLogs,
  searchUsers
}