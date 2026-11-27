const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const formatPrice = (value) => inr.format(Number(value) || 0);

export const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

export const STATUS_LABEL = {
  pending: "Waiting for staff",
  accepted: "Accepted",
  preparing: "Preparing",
  ready: "Ready",
  served: "Served",
  cancelled: "Cancelled",
};
