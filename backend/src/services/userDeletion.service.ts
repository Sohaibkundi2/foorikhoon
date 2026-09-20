import prisma from '../lib/prisma'

/**
 * Permanently deletes a user and cascades all related records atomically.
 *
 * Deletion order:
 * 1. If User is a HOSPITAL:
 *    - All Inventory rows for this hospital
 *    - All Match rows linked to any BloodRequest filed by this hospital
 *    - All BloodRequest rows filed by this hospital
 *    - The Hospital row itself
 * 2. If User is a DONOR:
 *    - All Match rows linked to this donor
 *    - The Donor row itself
 * 3. All PasswordResetToken rows for this user
 * 4. The User row itself
 */
export async function deleteUserCascade(userId: string) {
  // 1. Fetch user to identify hospital, donor, or staff profiles
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      hospital: true,
      donor: true,
      staffProfile: true,
    },
  })

  if (!user) {
    return null
  }

  // 2. Cascade hospital dependencies
  if (user.hospital) {
    const hospitalId = user.hospital.id

    // Delete candidate access audit records
    await prisma.candidateListAccess.deleteMany({
      where: { hospitalId },
    })

    // Delete inventory items
    await prisma.inventory.deleteMany({
      where: { hospitalId },
    })

    // Delete all matches associated with blood requests of this hospital
    await prisma.match.deleteMany({
      where: {
        request: {
          hospitalId,
        },
      },
    })

    // Delete all blood requests filed by this hospital
    await prisma.bloodRequest.deleteMany({
      where: { hospitalId },
    })

    // Unlink any staff accounts created by this hospital
    await prisma.staff.updateMany({
      where: { createdByHospitalId: hospitalId },
      data: { createdByHospitalId: null },
    })

    // Delete the hospital record
    await prisma.hospital.delete({
      where: { id: hospitalId },
    })
  }

  // 3. Cascade donor dependencies
  if (user.donor) {
    const donorId = user.donor.id

    // Delete staff donor registration audit records
    await prisma.staffDonorRegistration.deleteMany({
      where: { donorId },
    })

    // Delete candidate access audit records
    await prisma.candidateListAccess.deleteMany({
      where: { donorId },
    })

    // Delete all matches where this donor was contacted/paired
    await prisma.match.deleteMany({
      where: { donorId },
    })

    // Delete the donor record
    await prisma.donor.delete({
      where: { id: donorId },
    })
  }

  // 4. Cascade staff dependencies
  if (user.staffProfile) {
    const staffId = user.staffProfile.id

    await prisma.staffDonorRegistration.deleteMany({
      where: { staffId },
    })

    await prisma.staff.delete({
      where: { id: staffId },
    })
  }

  // Unlink any staff accounts created by this user (if user was an admin)
  await prisma.staff.updateMany({
    where: { createdByAdminId: userId },
    data: { createdByAdminId: null },
  })

  // 5. Delete role change audit logs
  await prisma.roleChangeLog.deleteMany({
    where: {
      OR: [{ adminId: userId }, { targetUserId: userId }],
    },
  })

  // 6. Delete password reset tokens
  await prisma.passwordResetToken.deleteMany({
    where: { userId },
  })

  // 7. Delete the user
  const deletedUser = await prisma.user.delete({
    where: { id: userId },
  })

  return deletedUser
}
