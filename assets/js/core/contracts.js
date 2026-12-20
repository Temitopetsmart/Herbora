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
  const TRACKING_STATUS_LABELS = Object.freeze({
    order_placed:"Order placed",order_update:"Order update",payment_confirmed:"Payment confirmed",confirmed:"Confirmed",
    processing:"Processing",packed:"Packed",dispatched:"Dispatched",out_for_delivery:"Out for delivery",
    ready_for_pickup:"Ready for pickup",collected:"Collected",delivered:"Delivered",cancelled:"Order cancelled",
    expired:"Order expired"
  });
  const normaliseTrackingStatus = value => {
    const raw=String(value??"").trim(),key=raw.toLowerCase().replaceAll(" ","_").replaceAll("-","_");
    if(TRACKING_STATUS_LABELS[key])return key;
    if(key==="order_cancelled")return "cancelled";
    if(ORDER_STATUS_LABELS[key])return key;
    const alias=ORDER_ALIASES[raw.toLowerCase()];
    return alias||"order_update";
  };
  const trackingStatusLabel = value => {
    const raw=String(value??"");
    if(TRACKING_STATUS_LABELS[raw])return TRACKING_STATUS_LABELS[raw];
    if(ORDER_STATUS_LABELS[raw])return ORDER_STATUS_LABELS[raw];
    const alias=ORDER_ALIASES[raw.toLowerCase()];
    return alias?ORDER_STATUS_LABELS[alias]:raw||"Order update";
  };
  const isMinor = value => value!==null&&value!==undefined&&value!==""&&Number.isSafeInteger(Number(value));
  const normaliseOrderDto = value => {
    const record=value&&typeof value==="object"?value:{};
    const paymentStatus=normalisePaymentStatus(record.paymentStatus??record.payment?.status);
    const orderStatus=normaliseOrderStatus(record.orderStatus??record.status);
    const items=(Array.isArray(record.items)?record.items:[]).filter(item=>item&&typeof item==="object").map(item=>{
      const qty=Math.max(0,Math.floor(Number(item.qty??item.quantity)||0));
      const unitPriceMinor=isMinor(item.unitPriceMinor)?Number(item.unitPriceMinor):toMinorUnits(item.price??item.unitPrice)??0;
      return {
        productId:String(item.productId??item.id??""),
        variantId:item.variantId==null?null:String(item.variantId),
        sku:item.sku==null?null:String(item.sku),
        name:String(item.name??"Product"),
        variantLabel:String(item.variantLabel??item.size??""),
        qty,
        unitPriceMinor,
        lineTotalMinor:isMinor(item.lineTotalMinor)?Number(item.lineTotalMinor):unitPriceMinor*qty
      };
    });
    const subtotalMinor=isMinor(record.subtotalMinor)?Number(record.subtotalMinor):toMinorUnits(record.subtotal)??items.reduce((sum,item)=>sum+item.lineTotalMinor,0);
    const deliveryFeeMinor=isMinor(record.deliveryFeeMinor)?Number(record.deliveryFeeMinor):toMinorUnits(record.fee)??0;
    const totalMinor=isMinor(record.totalMinor)?Number(record.totalMinor):toMinorUnits(record.total)??subtotalMinor+deliveryFeeMinor;
    const createdAt=toIsoUtc(record.createdAt??record.created);
    const updatedAt=toIsoUtc(record.updatedAt??record.updated??createdAt);
    const legacyEvents=Array.isArray(record.tracking?.events)?record.tracking.events:[];
    const sourceEvents=Array.isArray(record.trackingEvents)?record.trackingEvents:legacyEvents;
    const trackingEvents=sourceEvents.filter(event=>event&&typeof event==="object").map(event=>({
      id:event.id==null?null:String(event.id),
      status:normaliseTrackingStatus(event.status),
      note:String(event.note??""),
      location:event.location??null,
      occurredAt:toIsoUtc(event.occurredAt??event.timestamp),
      actorId:event.actorId==null?null:String(event.actorId)
    }));
    const payment=record.payment&&typeof record.payment==="object"?record.payment:{
      provider:null,
      providerReference:record.txRef==null?null:String(record.txRef),
      amountMinor:totalMinor,
      currency:String(record.currency||"NGN"),
      status:paymentStatus,
      paidAt:null
    };
    return {
      id:String(record.id??record.publicRef??record.ref??""),
      publicRef:String(record.publicRef??record.ref??""),
      clientRequestId:record.clientRequestId==null?null:String(record.clientRequestId),
      userId:record.userId==null?null:String(record.userId),
      contact:record.contact&&typeof record.contact==="object"?record.contact:{},
      fulfilmentMethod:record.fulfilmentMethod??record.method??"delivery",
      addressSnapshot:record.addressSnapshot??record.address??null,
      items,
      currency:String(record.currency||"NGN"),
      subtotalMinor,
      deliveryFeeMinor,
      discountTotalMinor:isMinor(record.discountTotalMinor)?Number(record.discountTotalMinor):0,
      taxTotalMinor:isMinor(record.taxTotalMinor)?Number(record.taxTotalMinor):0,
      totalMinor,
      orderStatus,
      paymentStatus,
      payment:{
        provider:payment.provider??null,
        providerReference:payment.providerReference??record.txRef??null,
        amountMinor:isMinor(payment.amountMinor)?Number(payment.amountMinor):totalMinor,
        currency:String(payment.currency||record.currency||"NGN"),
        status:normalisePaymentStatus(payment.status??paymentStatus),
        paidAt:toIsoUtc(payment.paidAt)
      },
      paymentMethod:record.paymentMethod??record.payWith??null,
      expiresAt:toIsoUtc(record.expiresAt),
      trackingCurrentLocation:record.trackingCurrentLocation??record.tracking?.currentLocation??null,
      trackingEvents,
      createdAt,
      updatedAt,
      createdBy:record.createdBy??record.userId??null,
      updatedBy:record.updatedBy??null
    };
  };
  const orderViewModel = value => {
    const dto=normaliseOrderDto(value);
    return {
      ...dto,
      ref:dto.publicRef,
      created:dto.createdAt,
      updated:dto.updatedAt,
      method:dto.fulfilmentMethod,
      address:dto.addressSnapshot,
      payWith:dto.paymentMethod,
      status:orderStatusLabel(dto.orderStatus),
      items:dto.items.map(item=>({...item,id:item.productId,size:item.variantLabel,price:fromMinorUnits(item.unitPriceMinor)})),
      subtotal:fromMinorUnits(dto.subtotalMinor)??0,
      fee:fromMinorUnits(dto.deliveryFeeMinor)??0,
      total:fromMinorUnits(dto.totalMinor)??0,
      txRef:dto.payment.providerReference,
      tracking:{
        currentLocation:dto.trackingCurrentLocation,
        events:dto.trackingEvents.map(event=>({
          ...event,
          status:trackingStatusLabel(event.status),
          timestamp:event.occurredAt
        }))
      }
    };
  };

  const normaliseCode = value => String(value??"").trim().toLowerCase().replaceAll("-","_");
  const CONSULTATION_STATUS_LABELS = Object.freeze({
    held:"Awaiting payment",pending_payment:"Awaiting payment",confirmed:"Confirmed",
    completed:"Completed",cancelled:"Cancelled",expired:"Expired"
  });
  const CONSULTATION_STATUS_ALIASES = Object.freeze({
    "awaiting payment":"held","slot held":"held","pending payment":"pending_payment",
    confirmed:"confirmed",completed:"completed",cancelled:"cancelled",canceled:"cancelled",expired:"expired"
  });
  const normaliseConsultationStatus = value => {
    const key=normaliseCode(value);
    return CONSULTATION_STATUS_LABELS[key]?key:CONSULTATION_STATUS_ALIASES[String(value??"").trim().toLowerCase()]||"held";
  };
  const consultationStatusLabel = value => CONSULTATION_STATUS_LABELS[normaliseConsultationStatus(value)];
  const normaliseBookingDto = value => {
    const record=value&&typeof value==="object"?value:{};
    const type=record.type==="paid"?"paid":"free";
    const feeMinor=isMinor(record.feeMinor)?Number(record.feeMinor):toMinorUnits(record.fee)??0;
    const startsAt=toIsoUtc(record.startsAt)||lagosDateTimeToIso(record.date,record.time);
    const holdExpiresAt=toIsoUtc(record.holdExpiresAt)||(Number(record.holdUntil)>0?toIsoUtc(record.holdUntil):null);
    const createdAt=toIsoUtc(record.createdAt??record.created);
    const updatedAt=toIsoUtc(record.updatedAt??record.updated??createdAt);
    const paymentStatus=normalisePaymentStatus(record.paymentStatus??record.payment?.status??(type==="free"?"not_required":"pending"));
    const status=normaliseConsultationStatus(record.statusCode??record.status);
    const contact=record.contact&&typeof record.contact==="object"?record.contact:{
      name:String(record.name??""),email:record.email??null,phone:String(record.phone??"")
    };
    const payment=record.payment&&typeof record.payment==="object"?record.payment:{
      provider:null,providerReference:record.txRef??null,amountMinor:feeMinor,currency:"NGN",status:paymentStatus,paidAt:null
    };
    return {
      id:String(record.id??record.publicRef??record.ref??""),
      publicRef:String(record.publicRef??record.ref??""),
      userId:record.userId==null?null:String(record.userId),
      type,
      startsAt,
      timeZone:String(record.timeZone||"Africa/Lagos"),
      durationMinutes:Math.max(1,Math.floor(Number(record.durationMinutes??record.minutes)||(type==="paid"?30:15))),
      feeMinor,
      status,
      paymentStatus,
      payment:{
        provider:payment.provider??null,
        providerReference:payment.providerReference??record.txRef??null,
        amountMinor:isMinor(payment.amountMinor)?Number(payment.amountMinor):feeMinor,
        currency:String(payment.currency||"NGN"),
        status:normalisePaymentStatus(payment.status??paymentStatus),
        paidAt:toIsoUtc(payment.paidAt)
      },
      holdExpiresAt,
      contact:{
        name:String(contact.name??""),
        email:contact.email==null?null:String(contact.email),
        phone:String(contact.phone??"")
      },
      reason:String(record.reason??""),
      createdAt,
      updatedAt,
      createdBy:record.createdBy??record.userId??null,
      updatedBy:record.updatedBy??null
    };
  };
  const bookingViewModel = value => {
    const dto=normaliseBookingDto(value);
    const start=dto.startsAt?new Date(dto.startsAt):null;
    const dateParts=start&&!Number.isNaN(start.getTime())?new Intl.DateTimeFormat("en-CA",{
      timeZone:dto.timeZone,year:"numeric",month:"2-digit",day:"2-digit"
    }).formatToParts(start):[];
    const part=name=>dateParts.find(item=>item.type===name)?.value||"";
    const date=part("year")&&part("month")&&part("day")?part("year")+"-"+part("month")+"-"+part("day"):"";
    const time=start&&!Number.isNaN(start.getTime())?new Intl.DateTimeFormat("en-GB",{
      timeZone:dto.timeZone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"
    }).format(start):"";
    return {
      ...dto,
      ref:dto.publicRef,
      date,
      time,
      minutes:dto.durationMinutes,
      fee:fromMinorUnits(dto.feeMinor)??0,
      statusCode:dto.status,
      status:consultationStatusLabel(dto.status),
      holdUntil:dto.holdExpiresAt?Date.parse(dto.holdExpiresAt):0,
      name:dto.contact.name,
      email:dto.contact.email,
      phone:dto.contact.phone,
      created:dto.createdAt,
      updated:dto.updatedAt
    };
  };

  const normaliseCategoryDto = value => {
    const record=value&&typeof value==="object"?value:{};
    const name=String(record.name??"").trim();
    const slug=String(record.slug??name.toLowerCase().replace(/[^a-z0-9\s-]/g,"").trim().replace(/\s+/g,"-"));
    return {
      id:String(record.id??slug),
      name,
      slug,
      icon:String(record.icon??""),
      imageUrl:record.image!=null&&String(record.image)!==String(record.imageUrl??"")?String(record.image):record.imageUrl??record.image??null,
      sortOrder:Number.isSafeInteger(Number(record.sortOrder))?Number(record.sortOrder):0,
      status:record.status==="archived"?"archived":"active",
      createdAt:toIsoUtc(record.createdAt),
      updatedAt:toIsoUtc(record.updatedAt),
      createdBy:record.createdBy??null,
      updatedBy:record.updatedBy??null
    };
  };
  const categoryViewModel = value => {
    const dto=normaliseCategoryDto(value);
    return {...dto,image:dto.imageUrl||""};
  };
  const normaliseProductDto = value => {
    const record=value&&typeof value==="object"?value:{};
    const id=String(record.id??"");
    const name=String(record.name??"");
    const rawVariants=Array.isArray(record.variants)&&record.variants.length?record.variants:[{
      id:"var_"+id+"_default",name:record.size??"",sizeLabel:record.size??"",
      priceMinor:toMinorUnits(record.price)??0,stockQty:record.inStock===false?0:null,
      reservedQty:0,lowStockThreshold:null,isAvailable:record.inStock!==false
    }];
    const variants=rawVariants.filter(variant=>variant&&typeof variant==="object").map((variant,index)=>{
      const stockQty=Number.isSafeInteger(Number(variant.stockQty))&&variant.stockQty!==null?Number(variant.stockQty):null;
      const reservedQty=Number.isSafeInteger(Number(variant.reservedQty))?Math.max(0,Number(variant.reservedQty)):0;
      const priceMinor=isMinor(variant.priceMinor)?Number(variant.priceMinor):toMinorUnits(variant.price)??toMinorUnits(record.price)??0;
      const sizeLabel=String(variant.sizeLabel??variant.name??record.size??"");
      const isAvailable=stockQty===null?Boolean(variant.isAvailable??record.inStock??true):stockQty-reservedQty>0;
      return {
        id:String(variant.id??("var_"+id+"_"+(index+1))),
        sku:variant.sku==null?null:String(variant.sku),
        name:String(variant.name??sizeLabel),
        sizeLabel,
        priceMinor,
        stockQty,
        reservedQty,
        lowStockThreshold:variant.lowStockThreshold!==null&&variant.lowStockThreshold!==undefined&&Number.isSafeInteger(Number(variant.lowStockThreshold))?Number(variant.lowStockThreshold):null,
        isAvailable
      };
    });
    let images=Array.isArray(record.images)?record.images.filter(Boolean).map((image,index)=>typeof image==="string"?{
      url:image,alt:name,sortOrder:index
    }:{
      url:String(image.url??""),alt:String(image.alt??name),sortOrder:Number.isSafeInteger(Number(image.sortOrder))?Number(image.sortOrder):index
    }):record.image?[{url:String(record.image),alt:name,sortOrder:0}]:[];
    if(Object.prototype.hasOwnProperty.call(record,"image")&&String(record.image??"")!==String(images[0]?.url??"")){
      images=record.image?[{url:String(record.image),alt:name,sortOrder:0},...images.slice(1)]:[];
    }
    return {
      id,
      slug:String(record.slug??""),
      name,
      description:String(record.description??""),
      categoryId:String(record.categoryId??record.category??""),
      status:record.status==="archived"?"archived":"active",
      featured:Boolean(record.featured),
      bestSeller:Object.prototype.hasOwnProperty.call(record,"best")&&Boolean(record.best)!==Boolean(record.bestSeller)?Boolean(record.best):Boolean(record.bestSeller??record.best),
      tone:String(record.tone??""),
      images,
      variants,
      seo:record.seo&&typeof record.seo==="object"?record.seo:{title:"",description:""},
      createdAt:toIsoUtc(record.createdAt),
      updatedAt:toIsoUtc(record.updatedAt),
      createdBy:record.createdBy??null,
      updatedBy:record.updatedBy??null
    };
  };
  const productViewModel = (value,categories=[]) => {
    const dto=normaliseProductDto(value);
    const category=categories.find(item=>String(item.id)===dto.categoryId||String(item.slug)===dto.categoryId);
    const primary=dto.variants.find((variant)=>variant.isAvailable)||dto.variants[0]||{priceMinor:0,sizeLabel:"",isAvailable:false};
    return {
      ...dto,
      category:dto.categoryId,
      categoryName:category?.name||String(value?.categoryName??value?.category??""),
      price:fromMinorUnits(primary.priceMinor)??0,
      priceMinor:primary.priceMinor,
      size:primary.sizeLabel,
      inStock:primary.isAvailable,
      best:dto.bestSeller,
      image:dto.images[0]?.url||""
    };
  };

  const normaliseAddressDto = (value,userId,index,userName,userPhone,userCreatedAt) => {
    const record=value&&typeof value==="object"?value:{};
    const createdAt=toIsoUtc(record.createdAt)||userCreatedAt||null;
    return {
      id:String(record.id||("addr_"+String(userId||"user")+"_"+(index+1))),
      label:String(record.label??(index===0?"Home":"Address "+(index+1))),
      recipientName:String(record.recipientName??userName??""),
      phone:String(record.phone??userPhone??""),
      countryCode:String(record.countryCode??"NG"),
      state:String(record.state??""),
      lga:String(record.lga??""),
      area:String(record.area??record.city??""),
      street:String(record.street??record.addressLine1??""),
      deliveryInstructions:String(record.deliveryInstructions??record.addressLine2??""),
      postalCode:String(record.postalCode??""),
      isDefault:Boolean(record.isDefault??index===0),
      createdAt,
      updatedAt:toIsoUtc(record.updatedAt)||createdAt,
      createdBy:record.createdBy??userId??null,
      updatedBy:record.updatedBy??null
    };
  };
  const addressViewModel = value => {
    const dto=normaliseAddressDto(value,value?.createdBy,0,"","",null);
    return {...dto,addressLine1:dto.street,addressLine2:dto.deliveryInstructions,city:dto.area};
  };
  const normaliseUserDto = value => {
    const record=value&&typeof value==="object"?value:{};
    const id=String(record.id??"");
    const createdAt=toIsoUtc(record.createdAt??record.created);
    return {
      id,
      name:String(record.name??"").trim(),
      email:String(record.email??"").trim().toLowerCase(),
      phone:String(record.phone??"").trim(),
      addresses:Array.isArray(record.addresses)?record.addresses.slice(0,20).map((address,index)=>normaliseAddressDto(address,id,index,record.name,record.phone,createdAt)):[],
      emailVerifiedAt:toIsoUtc(record.emailVerifiedAt),
      createdAt,
      updatedAt:toIsoUtc(record.updatedAt??record.updated)||createdAt,
      createdBy:record.createdBy??null,
      updatedBy:record.updatedBy??null
    };
  };
  const userViewModel = value => {
    const dto=normaliseUserDto(value);
    return {...dto,addresses:dto.addresses.map(address=>({...address,addressLine1:address.street,addressLine2:address.deliveryInstructions,city:address.area}))};
  };

  const normaliseSettingsDto = value => {
    const record=value&&typeof value==="object"?value:{};
    const contact=record.publicContact&&typeof record.publicContact==="object"?record.publicContact:{};
    const pickup=record.pickup&&typeof record.pickup==="object"?record.pickup:{};
    const delivery=record.delivery&&typeof record.delivery==="object"?record.delivery:{};
    const consultation=record.consultation&&typeof record.consultation==="object"?record.consultation:{};
    const feeMinor=isMinor(consultation.feeMinor)?consultation.feeMinor:toMinorUnits(record.paidFee??consultation.paidFee??5000)??500000;
    const freeThresholdMinor=isMinor(delivery.freeDeliveryThresholdMinor)?delivery.freeDeliveryThresholdMinor:toMinorUnits(record.freeDeliveryThreshold??30000)??3000000;
    const days=Array.isArray(consultation.days)?consultation.days:Array.isArray(record.consultDays)?record.consultDays:[1,2,3,4,5];
    const times=Array.isArray(consultation.times)?consultation.times:Array.isArray(record.consultTimes)?record.consultTimes:["09:00","10:00","11:00","13:00","14:00","15:00"];
    const zones=Array.isArray(delivery.zones)?delivery.zones:Array.isArray(record.deliveryZones)?record.deliveryZones:[];
    return {
      id:"store",
      storeName:String(record.storeName??"Herbora").trim()||"Herbora",
      publicContact:{email:String(contact.email??record.email??""),phone:String(contact.phone??record.phone??""),whatsapp:String(contact.whatsapp??record.whatsapp??"")},
      pickup:{address:String(pickup.address??record.address??"Store address to be supplied"),note:String(pickup.note??record.pickupNote??"")},
      delivery:{zones:zones.map(zone=>({state:String(zone.state??""),feeMinor:isMinor(zone.feeMinor)?zone.feeMinor:toMinorUnits(zone.fee??0)??0,etaLabel:String(zone.etaLabel??""),active:zone.active!==false})),freeDeliveryThresholdMinor:freeThresholdMinor},
      consultation:{days:[...new Set(days.map(Number).filter(day=>Number.isInteger(day)&&day>=0&&day<=6))],times:[...new Set(times.map(String).filter(time=>/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))].sort(),feeMinor,daysAhead:Math.min(90,Math.max(1,Number(consultation.daysAhead??record.daysAhead)||30)),timeZone:"Africa/Lagos"},
      currency:"NGN",timeZone:"Africa/Lagos",updatedAt:toIsoUtc(record.updatedAt),updatedBy:record.updatedBy??null
    };
  };
  const settingsViewModel = value => {
    const dto=normaliseSettingsDto(value);
    return {...dto,email:dto.publicContact.email,phone:dto.publicContact.phone,whatsapp:dto.publicContact.whatsapp,address:dto.pickup.address,pickupNote:dto.pickup.note,consultDays:[...dto.consultation.days],consultTimes:[...dto.consultation.times],paidFee:fromMinorUnits(dto.consultation.feeMinor)??0,daysAhead:dto.consultation.daysAhead,deliveryZones:dto.delivery.zones,freeDeliveryThreshold:fromMinorUnits(dto.delivery.freeDeliveryThresholdMinor)??0};
  };

  window.HerboraContracts=Object.freeze({
    currency:"NGN",timeZone:"Africa/Lagos",ORDER_STATUS_LABELS,PAYMENT_STATUS_LABELS,REVIEW_STATUS_LABELS,
    normaliseOrderStatus,normalisePaymentStatus,normaliseReviewStatus,normaliseTrackingStatus,normaliseConsultationStatus,trackingStatusLabel,normaliseOrderDto,orderViewModel,normaliseBookingDto,bookingViewModel,consultationStatusLabel,normaliseCategoryDto,categoryViewModel,normaliseProductDto,productViewModel,normaliseAddressDto,addressViewModel,normaliseUserDto,userViewModel,normaliseSettingsDto,settingsViewModel,
    orderStatusLabel,paymentStatusLabel,reviewStatusLabel,
    toMinorUnits,fromMinorUnits,formatMoneyMinor,toIsoUtc,legacyDateToIso,lagosDateTimeToIso
  });
})();
