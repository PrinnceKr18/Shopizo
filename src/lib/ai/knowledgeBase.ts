export const SHOPIZO_POLICIES = {
  shipping: {
    freeShippingThreshold: 99900, // ₹999.00
    standardDeliveryFee: 9900, // ₹99.00
    expressDeliveryFee: 19900, // ₹199.00
    metroTimelines: "2 to 3 business days",
    nonMetroTimelines: "4 to 7 business days",
    courierPartners: ["Shopizo Express", "BlueDart", "Delhivery"],
    tracking: "Real-time tracking links are provided via SMS and the Shopizo customer portal once dispatched.",
  },
  returnsAndRefunds: {
    windowDays: 7,
    conditions: [
      "Item must be unused, unwashed, and in its original retail packaging with all tags attached.",
      "Electronics must have all accessories, cables, manuals, and original warranty cards.",
      "Footwear must be tried on carpeted surfaces with the shoebox intact.",
    ],
    nonReturnableCategories: [
      "Innerwear and personal hygiene products",
      "Perishable gourmet items",
      "Software and downloadable digital goods",
    ],
    refundTimeline: "Refunds are processed within 48 hours of return inspection. Bank credit reflects in 3-5 business days for prepaid orders, or via bank transfer for Cash On Delivery orders.",
  },
  cancellation: {
    rule: "Orders can be instantly cancelled online as long as they are in 'Pending', 'Confirmed', or 'Processing' status prior to courier dispatch.",
    postDispatch: "Once 'Shipped', the order cannot be cancelled directly in transit; the customer may refuse delivery or initiate a return upon receipt.",
    refund: "100% immediate refund initiated to the original payment source upon cancellation.",
  },
  payments: {
    acceptedMethods: [
      "Credit & Debit Cards (Visa, MasterCard, RuPay, American Express)",
      "Unified Payments Interface (UPI via Google Pay, PhonePe, Paytm, BHIM)",
      "Net Banking across 50+ major banks",
      "Cash on Delivery (available on orders up to ₹25,000)",
    ],
    security: "256-bit SSL encryption. We never store CVV or raw card credentials.",
  },
  warranty: {
    electronics: "1 Year Official Brand Replacement Warranty against manufacturing defects.",
    accessories: "6 Months Limited Warranty on stitching and hardware.",
  },
  activeCoupons: [
    { code: "SHOPIZO10", discount: "10% OFF", minOrder: "₹999", maxDiscount: "₹500" },
    { code: "WELCOME500", discount: "Flat ₹500 OFF", minOrder: "₹2,499" },
    { code: "SUPERDEAL20", discount: "20% OFF", minOrder: "₹1,500", maxDiscount: "₹1,000" },
  ],
  supportEscalation: {
    humanSupportHours: "Monday to Saturday, 9:00 AM - 9:00 PM IST",
    email: "support@shopizo.com",
    phone: "1800-SHOPIZO (1800-746-7496)",
    averageResponseTime: "Within 2 hours during business hours",
  },
};
