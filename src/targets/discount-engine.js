export function calculateDiscount(member) {
    if (!member.isPremium) return member.isGold ? 0.1 : 0.05;
    if (member.years > 5) return member.isVip ? 0.5 : 0.3;
    return 0.2;
}
