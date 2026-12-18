export function shouldGrantSignupBonus({
  isNewUser,
  signupBonusClaimedAt,
}: {
  isNewUser: boolean;
  signupBonusClaimedAt: Date | null;
}) {
  return isNewUser && !signupBonusClaimedAt;
}
