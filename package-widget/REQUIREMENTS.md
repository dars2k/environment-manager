# Package widget: what the owner asked for

Read this before any change or review. QA goes through every line, and reports each one as pass, fail or not testable here.

## What it shows
1. Only tracked packages: the shop, and what is inside by the real item names, never a generic name if the mail has a better one.
   A spare part shows its description and its part number (the small size: the description). Many shops list the items only in the HTML of the mail, so read that too.
2. Simple, good-looking and dark, with one package large (but see 3). Clean flat category icons: no emoji, nothing generic.
3. The medium size is a list of packages, not one large package with arrows (1 package alone shows large). More packages than fit: arrows to go through them. The package that arrives first stands first.
4. On each package: the expected day and time, or the day it was ordered or shipped.

## What it tracks
5. Orders from any shop or courier, in English and Hebrew, not only AliExpress and Amazon.
6. A package that was delivered never shows as shipped. Check every way a mail can say it: a "delivered" mail, an AliExpress order marked as completed, a part of an Amazon shipment.
7. Amazon sends one mail for each shipment of an order. "Delivered" for one shipment does not close the others.
8. No delivery mail: when the day is over, the widget asks "Did it arrive?" with a button that marks it delivered, and an undo.
9. Delivered packages go a day after delivery, and do not come back.

## What a tap does
10. A tap on a package opens its own order. With no order page known: the shop's list of orders or its site, else a search for the shop.
11. A tap on a package never opens the widget's artifact in Claude, and never just the mail inbox. (iOS opens Claude for a tap on an empty area. That cannot be turned off, so keep the links large.)

## How to check
- `node package-widget/tests/any.test.js package-widget/widget.js`
- `node package-widget/tests/qa.test.js package-widget/widget.js`
- A bug that the owner reports: find it in the real mails first, add a test that fails, then fix it.
- No private mail data in the repository: no names, addresses, order or parcel numbers.
- Say what was not tried on a real iPhone.
