// Code Smell: High cognitive complexity
export function calculateDiscount(member) {
    if (member.isPremium) {
        if (member.years > 5) {
            if (member.isVip) {
                return 0.5;
            } else {
                return 0.3;
            }
        } else {
            return 0.2;
        }
    } else {
        if (member.isGold) {
            return 0.1;
        } else {
            return 0.05;
        }
    }
}
