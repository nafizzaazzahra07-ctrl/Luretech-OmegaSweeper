// Code Smell: Silent error handling and duplicated logic
export function syncPayment(payment) {
    try {
        if (!payment.id) {
            throw new Error("Missing ID");
        }
        // Logic ...
    } catch (err) {}
    
    // Duplicated validation
    if (!payment.id) {
        throw new Error("Missing ID");
    }
}
