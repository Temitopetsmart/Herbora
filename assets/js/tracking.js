/* Order tracking. The buttons stand in for the admin dashboard. */
const flowFor = (o) => [
  "Confirmed",
  "Processing",
  o.method === "pickup" ? "Ready for pickup" : "Shipped",
  "Delivered",
];

const tracking = (o) => {
  if (o.status === "Cancelled")
    return `<p class="note my-3">This order was cancelled. No money was taken in this demo.</p>`;
  const at = flowFor(o).indexOf(o.status);
  return `
    <ol class="track">${flowFor(o)
      .map((s, i) => `<li class="${i <= at ? "done" : ""}">${s}</li>`)
      .join("")}</ol>
    <div class="d-flex flex-wrap justify-content-center gap-2 d-print-none">
      ${at < 3 ? `<button class="btn btn-sm btn-outline-herb" data-advance="${o.ref}">Demo: next status</button>` : ""}
      ${at < 2 ? `<button class="btn btn-sm btn-link link-herb" data-cancel-order="${o.ref}">Cancel order</button>` : ""}
    </div>`;
};

document.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-advance], [data-cancel-order]");
  if (!button) return;
  const ref = button.dataset.advance || button.dataset.cancelOrder;
  const orders = Store.read("herbora_orders", []);
  const order = orders.find(
    (o) => o.ref === ref && o.userId === Auth.user()?.id,
  );
  if (!order || order.paymentStatus !== "paid" || order.status === "Cancelled")
    return;
  const at = flowFor(order).indexOf(order.status);

  if (button.dataset.advance) {
    order.status = flowFor(order)[Math.min(at + 1, 3)];
  } else {
    const answer = await Swal.fire({
      icon: "warning",
      title: "Cancel this order?",
      showCancelButton: true,
      confirmButtonText: "Yes, cancel",
      cancelButtonText: "Keep it",
      confirmButtonColor: "#153D2C",
    });
    if (!answer.isConfirmed || at > 1) return;
    order.status = "Cancelled";
  }
  Store.write("herbora_orders", orders);
  location.reload();
});
