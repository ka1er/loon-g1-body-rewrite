/* Fixed Google One SKU rewrite for Loon. */
"use strict";

(function () {
  var url = typeof $request === "object" && $request ? $request.url : "";
  var body = typeof $response === "object" && $response ? $response.body : undefined;
  var argument = typeof $argument === "undefined" ? null : $argument;
  var allowedSkus = [
    "com.google.GoogleMobile.30tb.m",
    "com.google.chrome.ios.30tb.m",
    "com.google.Gmail.30tb.m",
    "com.google.Maps.30tb.m",
    "com.google.calendar.30tb.m"
  ];
  var targetSku = argument &&
    typeof argument === "object" &&
    allowedSkus.indexOf(argument.sku) !== -1
    ? argument.sku
    : allowedSkus[0];

  if (typeof url !== "string" ||
      !/^https:\/\/one\.google\.com\/(?:u\/\d+\/)?ai(?:[?#]|$)/.test(url) ||
      typeof body !== "string") {
    $done({});
    return;
  }

  var rewritten = body.replace(
    /(^|[^A-Za-z0-9._@%-])(g1\.ios\.20tb\.m\.v2)(?=$|[^A-Za-z0-9._-])/g,
    function (match, before) {
      return before + targetSku;
    }
  );

  $done(rewritten === body ? {} : { body: rewritten });
})();
