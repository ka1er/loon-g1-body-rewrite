/* Fixed Google One SKU rewrite for Loon. */
"use strict";

(function () {
  var url = typeof $request === "object" && $request ? $request.url : "";
  var body = typeof $response === "object" && $response ? $response.body : undefined;

  if (typeof url !== "string" ||
      !/^https:\/\/one\.google\.com\/(?:u\/\d+\/)?ai(?:[?#]|$)/.test(url) ||
      typeof body !== "string") {
    $done({});
    return;
  }

  var rewritten = body.replace(
    /(^|[^A-Za-z0-9._@%-])(g1\.ios\.20tb\.m\.v2)(?=$|[^A-Za-z0-9._-])/g,
    function (match, before) {
      return before + "com.google.GoogleMobile.30tb.m";
    }
  );

  $done(rewritten === body ? {} : { body: rewritten });
})();
