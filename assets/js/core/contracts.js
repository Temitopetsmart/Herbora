/* Canonical Herbora API contract helpers. */
(() => {
  "use strict";
  const ORDER_STATUS_LABELS = Object.freeze({
    pending_payment:"Awaiting payment",confirmed:"Confirmed",processing:"Processing",packed:"Packed",
    dispatched:"Dispatched",out_for_delivery:"Out for delivery",ready_for_pickup:"Ready for pickup",
    collected:"Collected",delivered:"Delivered",cancellation_requested:"Cancellation requested",
    cancelled:"Cancelled",expired:"Expired"
  });
  const PAYMENT_STATUS_LABELS = Object.freeze({
    pending:"Awaiting payment",processing:"Processing payment",paid:"Paid",failed:"Payment failed",
    expired:"Payment expired",partially_refunded:"Partially refunded",refunded:"Refunded",
    not_required:"Not required"
  });
  const REVIEW_STATUS_LABELS = Object.freeze({pending:"Awaiting review",published:"Published",rejected:"Rejected"});
  const ORDER_ALIASES = Object.freeze({
    "awaiting payment":"pending_payment",shipped:"dispatched","out for delivery":"out_for_delivery",
    "ready for pickup":"ready_for_pickup","cancellation requested":"cancellation_requested",
    cancelled:"cancelled",canceled:"cancelled"
  });
  const PAYMENT_ALIASES = Object.freeze({
    "awaiting payment":"pending","processing payment":"processing","payment failed":"failed",
    "payment expired":"expired","partially refunded":"partially_refunded","not required":"not_required",
    cancelled:"failed",canceled:"failed"
  });
  const normaliseOrderStatus = value => {
    const key=String(value??"").trim().toLowerCase().replaceAll("-","_");
    return ORDER_STATUS_LABELS[key]?key:ORDER_ALIASES[String(value??"").trim().toLowerCase()]||"pending_payment";
  };
  const normalisePaymentStatus = value => {
    const key=String(value??"").trim().toLowerCase().replaceAll("-","_");
    return PAYMENT_STATUS_LABELS[key]?key:PAYMENT_ALIASES[String(value??"").trim().toLowerCase()]||"pending";
  };
  const normaliseReviewStatus = value => {
    const key=String(value??"").trim().toLowerCase();
    return REVIEW_STATUS_LABELS[key]?key:"pending";
  };
  const orderStatusLabel = value => ORDER_STATUS_LABELS[normaliseOrderStatus(value)];
  const paymentStatusLabel = value => PAYMENT_STATUS_LABELS[normalisePaymentStatus(value)];
  const reviewStatusLabel = value => REVIEW_STATUS_LABELS[normaliseReviewStatus(value)];
  const toMinorUnits = value => value!==null&&value!==undefined&&value!==""&&Number.isFinite(Number(value))?Math.round(Number(value)*100):null;
  const fromMinorUnits = value => value!==null&&value!==undefined&&value!==""&&Number.isSafeInteger(Number(value))?Number(value)/100:null;
  const formatMoneyMinor = (value,locale="en-NG",currency="NGN") => {
    const amount=fromMinorUnits(value);
    return amount===null?"—":new Intl.NumberFormat(locale,{style:"currency",currency,minimumFractionDigits:0,maximumFractionDigits:0}).format(amount);
  };
  const toIsoUtc = value => {
    if(value instanceof Date)return Number.isNaN(value.getTime())?null:value.toISOString();
    if(typeof value==="number"&&Number.isFinite(value)){const date=new Date(value);return Number.isNaN(date.getTime())?null:date.toISOString();}
    if(typeof value!=="string"||!value.trim())return null;
    const date=new Date(value);
    return Number.isNaN(date.getTime())?null:date.toISOString();
  };
  const legacyDateToIso = value => {
    if(typeof value!=="string")return toIsoUtc(value);
    const raw=value.trim(),iso=toIsoUtc(raw);
    if(iso)return iso;
    const match=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(!match)return null;
    const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]),date=new Date(Date.UTC(year,month-1,day));
    return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?date.toISOString():null;
  };
  const lagosDateTimeToIso = (date,time) => {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date))||!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(time)))return null;
    const [year,month,day]=String(date).split("-").map(Number);
    const calendarDate=new Date(Date.UTC(year,month-1,day));
    if(calendarDate.getUTCFullYear()!==year||calendarDate.getUTCMonth()!==month-1||calendarDate.getUTCDate()!==day)return null;
    const value=new Date(String(date)+"T"+String(time)+":00+01:00");
    return Number.isNaN(value.getTime())?null:value.toISOString();
  };
  window.HerboraContracts=Object.freeze({
    currency:"NGN",timeZone:"Africa/Lagos",ORDER_STATUS_LABELS,PAYMENT_STATUS_LABELS,REVIEW_STATUS_LABELS,
    normaliseOrderStatus,normalisePaymentStatus,normaliseReviewStatus,
    orderStatusLabel,paymentStatusLabel,reviewStatusLabel,
    toMinorUnits,fromMinorUnits,formatMoneyMinor,toIsoUtc,legacyDateToIso,lagosDateTimeToIso
  });
})();
