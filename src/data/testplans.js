// Test plans for every [dook] resource on the Stonebridge server.
// Test ids are saved with results on the server: never rename an id once people have
// tested it. Add new tests with new ids instead.
//
// Staff split: testers who aren't admins only see player checks.
//   plan.staff = true      -> whole plan is staff-only
//   s(...) instead of t()  -> that check needs admin commands
//   staffSetup             -> setup notes only staff see
//
// state: 'live'      = running on the server and played
//        'untested'  = built and enabled, never checked in game
//        'dev'       = admin / developer tool

export const GROUPS = [
  { id: 'core', label: 'Arrival & Core' },
  { id: 'services', label: 'Emergency & Government' },
  { id: 'business', label: 'Businesses & Economy' },
  { id: 'jobs', label: 'Legal Jobs' },
  { id: 'leisure', label: 'Leisure & Property' },
  { id: 'dev', label: 'Staff & Dev Tools' },
];

const t = (id, title, steps, expect) => ({ id, title, steps, expect });
const s = (id, title, steps, expect) => ({ id, title, steps, expect, staff: true });

export const PLANS = [
  // ------------------------------------------------------------------ ARRIVAL & CORE
  {
    id: 'dook-loading', name: 'Loading Screen', group: 'core', state: 'live',
    about: 'City-branded loading screen: the background video with short slides timed to its scenes.',
    setup: ['Fully close FiveM and connect fresh so the loading screen plays from the start.'],
    tests: [
      t('video', 'Video plays and loops', ['Connect to the server.', 'Watch the background for the full minute.'], 'The video plays smoothly, loops without a black flash, and nothing covers the logo or the faction badges.'),
      t('slides', 'Slides match the scenes', ['Watch the bottom-right corner while the video plays.'], 'Each slide appears bottom-right only, changes on a scene cut, and is short enough to read before it goes.'),
      t('spinner', 'No FiveM busy spinner', ['Watch the bottom of the screen while assets load.'], 'FiveM\'s own "Loading game" spinner does not show over the bottom rail.'),
      t('handoff', 'Hands over cleanly', ['Wait until loading finishes.'], 'The screen fades out into character select with no frozen frame and no audio still playing.'),
    ],
  },
  {
    id: 'dook-welcome', name: 'First Day in Stonebridge', group: 'core', state: 'untested',
    about: 'New-character experience: coach arrival, Maureen at Alta Street, the starter flat with rent, and Stonebridge Temps shifts.',
    setup: ['Make a brand-new character (the arrival only runs once per character).'],
    staffSetup: ['Replay the coach with /arrivaltest and skip it with /welcomeskip.', 'Move NPCs and spots with /welcomeplace <name>.'],
    tests: [
      t('coach', 'Coach arrival', ['Create a new character and pick clothes at the bus station.', 'Spawn in.'], 'You arrive on the coach with your belt locked, the HUD is hidden during the scene, and you get off at the right stop.'),
      t('popups', 'Only one login pop-up', ['Spawn in as the new character.'], 'Only Maureen\'s welcome appears. No stack of other welcome messages.'),
      t('maureen', 'Meet Maureen', ['Follow the GPS to Maureen at Alta Street.', 'Talk to her through the target.'], 'The dialogue runs, she texts you on the yPhone, and the location arrives as a separate message after the words.'),
      t('flat', 'Starter flat hand-over', ['Finish Maureen\'s dialogue.', 'Go to Alta Street apartments and enter your flat.'], 'You get a flat in building 1 (Alta Street) and can enter it. Note the rent date shown.'),
      t('logout', 'Log out before Maureen', ['On another new character, log out before meeting Maureen.', 'Log back in.'], 'You are pointed at Maureen again on the next login.'),
      t('shift-market', 'Temps shift: market', ['Ask Maureen for a shift and pick the market.', 'Complete the shift.'], 'Waypoints make sense, every task can be finished, and you are paid at the end.'),
      t('shift-removals', 'Temps shift: removals', ['Take the removals shift and complete it, ideally with a second player.'], 'Shared tasks count for both players and both are paid.'),
      t('shift-cleanup', 'Temps shift: clean-up', ['Take the clean-up shift (Mirror Park lake, Vespucci Beach or University).', 'Clean every spot.'], 'Every spot can be walked to from the site centre and the shift completes.'),
      t('minimap', 'Minimap always on', ['Walk around on foot after the arrival.'], 'The minimap stays visible on foot.'),
    ],
  },
  {
    id: 'dook-startercar', name: 'Starter Car', group: 'core', state: 'live',
    about: 'Gives every new character a free Asbo parked at the Alta Street garage.',
    setup: ['Needs a character that has never received a starter car.'],
    staffSetup: ['/teststartercar gives one on demand.'],
    tests: [
      t('given', 'Car given once', ['Log in a brand-new character.', 'Open the Alta Street garage.'], 'One Asbo is in the garage at full fuel, engine and body.'),
      t('once', 'Not given twice', ['Log out and back in on the same character.'], 'No second car appears.'),
      t('drive', 'Car is usable', ['Take the Asbo out and drive it, then store it again.'], 'Keys work, it drives, and it parks back into the garage.'),
    ],
  },
  {
    id: 'dook-phoneguide', name: 'City Guide (Phone)', group: 'core', state: 'live',
    about: 'City Guide app on the yPhone with information for new citizens.',
    setup: [],
    tests: [
      t('open', 'App opens', ['Open the phone and tap City Guide.'], 'The app opens and fits the phone screen.'),
      t('content', 'Information is current', ['Read each section.'], 'Prices are in £, places exist on the map, and nothing mentions a script the server no longer runs.'),
    ],
  },
  {
    id: 'dook-inventory', name: 'Inventory', group: 'core', state: 'live',
    about: 'Replacement for qb-inventory: pockets, worn gear, backpacks, hotbar, ground, trunks and stashes. Answers as qb-inventory for other scripts.',
    setup: ['Use what you already carry, or buy cheap items at a 24/7 (water, sandwiches). Bags and clothing are at the clothing shops.'],
    staffSetup: ['Give items with /giveitem and reset with /resetinv.'],
    tests: [
      t('open', 'Open and close', ['Press the inventory key, then Esc.'], 'Pockets, equipment, jewellery row and ground panel all show; the camera and controls return when closed.'),
      t('move', 'Move, split and stack', ['Drag items between slots, split a stack with the amount control, then drag it back.'], 'Items move, split and re-stack, and the weight bar updates.'),
      t('use', 'Use and hotbar', ['Put a usable item in slot 1 and press 1.', 'Use an item from the item menu.'], 'The item is used once and the hotbar shows the right counts.'),
      t('give', 'Give to a player', ['Stand next to another player and Give an item.'], 'Only the nearby player receives it, the amount is right, and it leaves your pockets.'),
      t('drop', 'Drop and pick up', ['Drop an item on the ground, walk away, come back and pick it up.'], 'The drop stays put, other players see it, and it can be picked up.'),
      t('bag', 'Backpack', ['Wear a bag item.', 'Put things in it, take it off and put it back on.'], 'Extra slots appear when worn, and the bag keeps its contents.'),
      t('trunk', 'Trunk and glovebox', ['Open a car boot from behind and the glovebox from inside.'], 'Each opens the right container, and items stay with that plate.'),
      t('stash', 'Stashes', ['Open a job or house stash, put an item in, close, reopen.'], 'The item is still there after reopening and after a server restart.'),
      t('weight', 'Weight limit', ['Try to pick up more than 75 kg in pockets.'], 'You are told it is too heavy and nothing is lost.'),
      t('clothing', 'Clothing toggles', ['Use the Top/Trousers/Gloves/Shoes toggles.'], 'Each piece comes off and goes back on without changing the outfit.'),
      t('body', 'Injuries on the body', ['Get injured (fall from a height), then open the inventory.'], 'The x-ray body shows the injured region and the injuries list on hover.'),
    ],
  },
  {
    id: 'dook-jobs', name: 'Jobs App (Multijob)', group: 'core', state: 'live',
    about: 'yPhone app to hold up to 3 jobs, switch between them and toggle duty. Replaces ps-multijob.',
    setup: ['Lend yourself the taxi job below as a second job. Hand it back when you finish.'],
    staffSetup: ['Add jobs with /addjob and remove them with /removejob.'],
    tests: [
      t('open', 'App opens', ['Open the phone and the Jobs app.'], 'Your jobs are listed with grade, salary and on-duty headcounts.'),
      t('collect', 'Jobs are collected', ['Lend yourself a job from another plan.'], 'It appears in the app automatically, up to 3 jobs.'),
      t('switch', 'Switch job', ['Switch to another job in the app.'], 'Your job changes straight away and the app updates without reopening.'),
      t('duty', 'Duty toggle', ['Toggle duty on a civilian job, then try on police or EMS.'], 'Civilian jobs toggle; police and EMS duty is locked to their stations.'),
      t('remove', 'Remove a job', ['Remove a saved job.'], 'It leaves the list and doesn\'t come back after relog.'),
    ],
  },
  {
    id: 'dook-laptop', name: 'SteelOS Laptop', group: 'core', state: 'live',
    about: 'The laptop item opens a desktop that launches every job and crime tablet as a window.',
    setup: ['Get a laptop with the test kit below. The VPN kit is only for the VPN check.'],
    tests: [
      t('open', 'Desktop opens', ['Use the laptop item.'], 'The desktop shows with only the apps you can use. Nothing has a padlock.'),
      t('window', 'Apps open in windows', ['Open Racing, Tow and Trucking.'], 'Each fits its window with a title bar; maximise and close work.'),
      t('offduty', 'Off duty notice', ['Open a job app while off duty for that job.'], 'You get a notification instead of the laptop closing.'),
      t('vpn', 'Apps unlocked by a VPN', ['Type /starttest vpn to get a VPN.', 'Open the laptop.'], 'Extra apps appear that were not there before. Marking this check takes the VPN back.'),
      t('hidden', 'Hidden apps', ['Once the VPN has been taken back, open the laptop again.'], 'The apps the VPN unlocked are not shown at all.'),
      t('close', 'Close cleanly', ['Close the laptop with an app still open.'], 'You can move and look around again; no stuck cursor.'),
    ],
  },
  {
    id: 'dook-discord', name: 'Discord Gang Roles', group: 'dev', state: 'live', staff: true,
    about: 'Gives Discord roles to match your gang and logs gang changes to each gang\'s channel.',
    setup: ['Your Discord must be linked to FiveM. The bot token lives in secrets.cfg.'],
    tests: [
      t('login', 'Role on login', ['Log in on a character in a gang.'], 'Your Discord gets that gang\'s role.'),
      t('change', 'Role follows gang changes', ['Get moved to another gang, then removed from it.'], 'The old role is removed, the new one is added, and none is left when you have no gang.'),
      t('log', 'Log channel', ['Make a gang change.'], 'A message appears in that gang\'s log channel.'),
    ],
  },

  // ------------------------------------------------------------------ EMERGENCY & GOVERNMENT
  {
    id: 'dook-police', name: 'Police Job', group: 'services', state: 'live',
    about: 'Open fork of hd-policejob wired to tk_mdt, tk_jail, tk_evidence and the inventory. Includes firearms authority and crime numbers.',
    setup: ['Lend yourself the police job below, then walk into the Rockford police station: its duty zone puts you on duty. A second tester plays the civilian.', 'F3 opens the police menu. Take what you need from the armoury, evidence bags included.', 'For the armoury check, one tester lends Constable and another lends Sergeant.'],
    tests: [
      t('duty', 'On duty at the station', ['Walk into the Rockford police station.'], 'You go on duty by yourself and the police menu opens on F3.'),
      t('cuff', 'Cuff, escort and uncuff', ['Cuff a player with /cuff, escort them, then uncuff.'], 'Animations play, the cuffed player can\'t run or use the inventory, and hands-up works.'),
      t('vehicle', 'Put in vehicle', ['Escort a cuffed player to a car within 6 m and put them in; then try a car far away.'], 'They go in the nearby car. The far car is refused with a notice.'),
      t('search', 'Frisk and search', ['Frisk a player, then do a full search while they are cuffed.'], 'Frisk keeps bags closed; full search opens containers and is logged.'),
      t('armoury', 'Armoury and firearms authority', ['Open the armoury as a Constable with no authority.', 'A Sergeant+ grants Class 1 via F3 > Firearms authority. Reopen.'], 'Guns are hidden until authorised, then only the authorised, trained class appears.'),
      t('evidence', 'Evidence bags and crime numbers', ['Fire a gun, then as police collect a casing with an empty evidence bag and pick "New crime number".'], 'The bag is used up, the casing carries an SMC- number, and a locker plus MDT incident are created.'),
      t('mdt-number', 'New MDT incident gets a number', ['Create a new incident in the MDT and save it.'], 'The title starts with an SMC- number and a matching locker exists.'),
      t('fine', 'Fine through the MDT', ['Fine a player from the MDT.'], 'The money actually leaves their bank and only on-duty police can do it.'),
      t('jail', 'Jail', ['Jail a cuffed player.'], 'They are released from cuffs, worn gear is stored, and it is returned on release.'),
      t('impound', 'Impound and depot', ['/impound a car, then /depot another.'], 'Both leave the street and show up in the right garage state.'),
      t('anklet', 'Ankle monitor', ['Put an anklet on a player and check /ankletlocation.'], 'The location shows on the map for police.'),
    ],
  },
  {
    id: 'dook-ems', name: 'Ambulance Service (EMS)', group: 'services', state: 'live',
    about: 'UK-style ambulance service: injuries, vitals, treatment, equipment, hospitals, ePCR tablet, prescriptions and custody fitness checks.',
    staffSetup: ['/emsinjure, /revive and /kill set up patients; /emsestates places hospital beds and points.'],
    setup: ['Lend yourself the EMS job below. A second tester is the patient.', 'Clock on at any hospital reception ("Clock on / off (staff)"), then collect supplies and a med bag from the Clinical stores. Stay on duty when you leave the building.', 'Lend Surgeon for the surgery check.'],
    tests: [
      t('down', 'Going down', ['Patient falls from a height or is shot.'], 'They go down with the death screen, the cause is right, and they can call 999.'),
      t('moved', 'Interact after body moved', ['Hit the downed patient with a car so they slide, then try to treat them.'], 'EMS can still target and treat them where they actually lie.'),
      t('assess', 'Assessment screen', ['As EMS, inspect the patient.'], 'The camera frames the patient, limb tags follow the bones, and the monitor shows heart rate.'),
      t('treat', 'Treat with the kit rail', ['Drag dressings, splints and fluids from the kit rail onto the right regions.'], 'Items are used from pockets or a nearby med bag and the wound status updates.'),
      t('revive', 'CPR and defib', ['Patient in cardiac arrest: do CPR and use the AED.'], 'The rhythm can be shocked or not as shown, and the patient can be brought back.'),
      t('medbag', 'Med bag', ['Use the medbag item, then target it to Open and Pick up.'], 'It is placed on the ground, opens as a stash, and supplies within 4 m can be used.'),
      t('trolley', 'Trolley and wheelchair', ['Load a patient on the trolley, wheel them, load into the ambulance.'], 'The patient moves with the trolley and loads into the vehicle.'),
      t('carry-bed', 'Carry to a bed', ['Fireman\'s carry a patient to a hospital bed.'], '"[E] Lay them on the bed" appears and the patient lies down with the bed camera.'),
      t('admit', 'Hospital admission and surgery', ['Admit the patient and do surgery in theatre.'], 'The skill check runs and injuries are fixed after surgery.'),
      t('epcr', 'ePCR tablet', ['Open the ePCR on F6, take a 999 call, fill ATMIST and NEWS2.'], 'The record saves and appears for the next crew.'),
      t('regen', 'Healing and hunger', ['Get lightly hurt and wait, then let hunger hit 0.'], 'Health slowly regenerates up to the cap while not bleeding; it stops while starving.'),
      t('prescription', 'Prescriptions', ['Write an FP10 and collect it at the pharmacy.'], 'The pharmacy charges and gives the medicine.'),
      t('firstaid', 'First aid for civilians', ['As a non-EMS player, target an injured standing player.'], '"First aid" is offered and helps.'),
      t('custody', 'Fitness to detain', ['Police ask EMS for a fitness-to-detain check on a cuffed player.'], 'The result is recorded and shown to police.'),
    ],
  },
  {
    id: 'dook-government', name: 'City Hall', group: 'services', state: 'live',
    about: 'Elections, tax, business registry, law votes and appointments, run from the mayor tablet and City Hall booths.',
    setup: ['Citizens use the City Hall booths and desks. For the appointments check, a second tester lends the City Hall staff job below and walks into City Hall to go on duty.'],
    staffSetup: ['/gov opens the mayor tablet from anywhere.'],
    tests: [
      s('election', 'Run an election', ['Open an election, have two players stand and vote, then close it.'], 'The winner gets the office straight away (or on next login if offline).'),
      t('business', 'Register a business', ['Register a business at the clerk.'], 'A job and a bank account are created and the owner is the boss.'),
      s('tax-sales', 'Sales tax', ['Set sales tax, then buy something from a shop.'], 'Tax is added, and City Hall\'s account goes up by that amount.'),
      s('tax-income', 'Income tax on paychecks', ['Set income tax and wait for a paycheck.'], 'The paycheck is reduced by the rate and City Hall is credited.'),
      t('mail', 'Offline mail', ['Do something that mails an offline player, then log them in.'], 'The mail arrives on their phone after login.'),
      t('appointments', 'Appointments', ['Book an appointment at the appointments desk.'], 'The mayor/clerk sees it on the tablet.'),
    ],
  },
  {
    id: 'dook-csgas', name: 'CS Gas Spray', group: 'services', state: 'live',
    about: 'Pepper spray weapon with limited uses, coughing and blurred vision. Gas masks protect.',
    setup: ['Lend yourself police Constable below, walk into the Rockford police station to go on duty, and take the CS spray from the armoury. A second tester is the target. For the gas mask check they buy a gas mask (mask 38, 46 or 175) at a clothing shop.'],
    tests: [
      t('spray', 'Spray a player', ['Spray a player within 5 m.'], 'They cough with blurred vision for about 10 seconds.'),
      t('mask', 'Gas mask protects', ['The target wears a gas mask; spray again.'], 'They are not affected.'),
      t('uses', 'Limited uses and cooldown', ['Spray until the can runs out.'], 'The can stops after 2 uses with a cooldown between them.'),
      t('collateral', 'Collateral', ['Spray in a crowd.'], 'Sometimes people near the target are affected too.'),
    ],
  },

  // ------------------------------------------------------------------ BUSINESSES & ECONOMY
  {
    id: 'dook-kitchen', name: 'Restaurant Kitchens', group: 'business', state: 'live',
    about: 'Burger Shot: real cooking stations, food freshness, order tickets, counter NPC and the Manager PC.',
    setup: [
      'Lend yourself a Burger Shot job below and walk into Burger Shot: its duty zone puts you on duty.',
      'Buy everything on the shopping list below. Both shops are side by side at the Vespucci market (by the beach). If one is out of stock, ask staff to fill it.',
      'Put it away before you cook: meat, cheese, lettuce, mayo and milk in the fridge; nuggets, chicken, frozen desserts and ice cream in the freezer; buns, potatoes and onions in the dry store.',
      'Lend Manager for the Manager PC and payroll checks.',
    ],
    // One of everything on the menu, using every station; a spare patty to burn and a spare onion slice.
    shopping: {
      title: 'Shopping list',
      note: 'Enough for one of every item on the menu, using every station once.',
      shops: [
        { shop: 'Organic Produce Supplies LTD', items: [
          ['Raw Beef Patty', 6, '5 burgers\' worth, plus 1 to burn for the grill check'],
          ['Burger Bun', 6, 'the 6 burgers'],
          ['Cheddar Slice', 7, '5 burgers (HeartStopper takes 2) and the cheese wrap'],
          ['Spicy Mayo', 4, 'Bleeder, Torpedo, Meat Free, Clucking Bell End'],
          ['Raw Chicken Patty', 1, 'Clucking Bell End'],
          ['Frozen Nuggets', 2, 'Shot Nuggets and the chicken wrap'],
          ['Frozen Rimjob', 1, 'pastry warmer'],
          ['Frozen CreamPie', 1, 'pastry warmer'],
          ['Milk', 1, 'milkshake'],
          ['Ice Cream', 1, 'milkshake'],
        ] },
        { shop: 'Vespucci Fresh Produce Market', items: [
          ['Potatoes', 1, 'chops into 3 portions of fries'],
          ['Onion', 2, 'chops into 6 slices: 4 burgers, onion rings and 1 spare'],
          ['Lettuce', 7, '5 burgers and both wraps'],
        ] },
        { shop: 'Drinks machines (free, the business pays)', items: [
          ['Medium Drinks Cup', 2, 'Coke and coffee'],
          ['Large Drinks Cup', 1, 'large Coke'],
        ] },
      ],
      cook: [
        'Chopping board: chop the potato and both onions.',
        'Grill: fill all 4 plates at once, then cook the 5th patty and burn the 6th.',
        'Deep fryer: both baskets at once, fries and onion rings; then both nuggets; then the chicken patty.',
        'Pastry warmer: both trays at once, Rimjob and CreamPie.',
        'Assembly line: Money Shot, HeartStopper, Bleeder, Torpedo, Meat Free, Clucking Bell End, chicken wrap and cheese wrap.',
        'Drinks machines: Coke and coffee at one, large Coke and milkshake at the other.',
        'Put the finished food in the heated pass for the freshness and counter NPC checks.',
      ],
    },
    staffSetup: ['Empty wholesalers? /fillwholesale tops up the abattoir and Vespucci market (add a wholesaler id and amount to pick one).'],
    tests: [
      t('grill', 'Grill', ['Cook a patty, flip it, take it off at the right time; then burn one.'], 'The grade matches the timing and burnt food comes out as burntfood.'),
      t('fryer', 'Fryer', ['Fry fries and shake in the window.'], 'The grade is right and oil condition drops over use.'),
      t('prep', 'Prep and assembly', ['Chop ingredients, then build a burger from memory.'], 'Yield depends on cuts and the build grade depends on mistakes and time.'),
      t('pour', 'Drinks', ['Pour a drink into the band; overfill one.'], 'A good pour gives the drink; overfilling wastes the cup.'),
      t('fresh', 'Freshness', ['Leave food out, then store some in the fridge and the heated pass.'], 'Food in storage decays more slowly and the tooltip shows freshness.'),
      t('tickets', 'Order tickets', ['Ring up a sale at the till.'], 'A ticket appears on the order screen; Ready notifies the customer.'),
      t('npc', 'Counter NPC', ['Have no staff on duty and buy from the counter NPC.'], 'It only appears with no staff on duty and sells fresh food from the pass and fridges.'),
      t('pc', 'Manager PC', ['As boss open the PC: Roster, Wages, Finances, Recipes.'], 'Every tab loads, hiring/firing works, and finances match the till.'),
      t('payroll', 'Payroll', ['Stay on duty inside Burger Shot for a payroll cycle.'], 'Wages come from the business account and are taxed.'),
      t('eat', 'Eating', ['Eat a Perfect burger and an Undercooked one.'], 'Perfect food fills more; undercooked food can make you sick.'),
      s('wholesale-fill', 'Fill the wholesalers', ['Run /fillwholesale, then visit the abattoir and the Vespucci market.'], 'Every line is in stock at 500 and buying one lowers it by one.'),
    ],
  },
  {
    id: 'dook-payments', name: 'Tally Tills & Fines', group: 'business', state: 'live',
    about: 'Business tills with a customer card reader, meal deals, reports and police fines. Replaces jim-payments.',
    setup: ['Lend yourself a Burger Shot job below and walk into Burger Shot to go on duty. A second tester is the customer and brings cash and a bank card.', 'Lend Manager for the meal deal and reports checks. The police fine needs a police tester (see the Police plan).'],
    tests: [
      t('sale', 'Ring up a sale', ['Add items and send to the customer.'], 'The customer sees the card reader with the total.'),
      t('tip', 'Card with tip', ['Customer pays by card with a 15% tip.'], 'Bank is charged, the business gets its share, and staff get commission + tip.'),
      t('cash', 'Cash payment', ['Customer pays cash.'], 'Cash moves and the sale is logged.'),
      t('meals', 'Meal deals', ['As manager build a meal in the Menu tab, then sell it.'], 'The Meals tab shows it with its saving and the price is right.'),
      t('toggle', 'Turn items off', ['Turn an item off in the menu.'], 'It disappears from the till and any meal using it hides.'),
      t('reports', 'Reports tab', ['Open Today and Reports as boss and as staff.'], 'Boss sees all sales; staff see only theirs.'),
      t('fine', 'Police fine', ['Police /polcharge a player.'], 'The penalty notice shows and the bank is charged (even into overdraft).'),
    ],
  },
  {
    id: 'dook-shops', name: 'Shop Self-Checkout', group: 'business', state: 'untested',
    about: 'Basket checkout for the NPC shops (24/7, hardware and the rest). Stock and prices still come from qb-shops.',
    setup: [],
    tests: [
      t('open', 'Checkout opens', ['Talk to a 24/7 shopkeeper.'], 'The basket screen opens with the shop\'s colours.'),
      t('basket', 'Fill the basket', ['Click to add, shift-click to add 5, right-click to remove.'], 'The total updates and matches the prices.'),
      t('pay', 'Pay cash and card', ['Pay once by cash and once by card.'], 'The right account is charged and items arrive.'),
      t('full', 'Full pockets', ['Fill your pockets, then buy more than fits.'], 'Items that don\'t fit are refunded.'),
      t('keys', 'Keyboard', ['Press Enter to pay, Esc to leave.'], 'Both work.'),
    ],
  },
  {
    id: 'dook-dash', name: 'Buber Eats', group: 'business', state: 'live',
    about: 'Food delivery phone app: customers order from restaurants, staff bag the order, Dashers deliver.',
    setup: ['Three testers: one lends a Burger Shot job below and goes on duty inside Burger Shot, one orders as the customer, one is the Dasher (no job needed).', 'Lend Manager for the promo check.'],
    tests: [
      t('offline', 'Restaurant offline', ['Open Buber Eats with nobody on duty at a restaurant.'], 'It shows offline but the menu can still be viewed.'),
      t('order', 'Place an order', ['Set a waypoint, order food with a tip.'], 'Card is charged and a DELIVERY ticket appears in the kitchen.'),
      t('bag', 'Bag the order', ['Staff use "Bag for delivery" on the order screen.'], 'A sealed eats_bag appears in the pass.'),
      t('dash', 'Dasher accepts and collects', ['Dasher goes live, accepts, collects the bag within 40 m.'], 'GPS routes to the restaurant then to the drop-off.'),
      t('deliver', 'Hand over', ['Dasher hands over within 6 m of the customer.'], 'The customer gets the food, the restaurant and Dasher are paid.'),
      t('refund', 'Cancel refunds', ['Cancel an order before it is bagged.'], 'The customer is refunded in full.'),
      t('rating', 'Ratings and live blip', ['Watch the Dasher blip during delivery, then rate them.'], 'The blip moves live and the rating saves.'),
      t('promo', 'Promos', ['Set a 20% promo on the Manager PC, then order.'], 'The discount applies and the restaurant pays for it.'),
    ],
  },
  {
    id: 'dook-vending', name: 'Vending Machines', group: 'business', state: 'live',
    about: 'Drinks and snacks from world vending machines.',
    setup: ['Carry some cash.'],
    tests: [
      t('use', 'Buy from a machine', ['Target a Sprunk/eCola machine and buy a drink.'], 'Cash is taken and the drink arrives.'),
      t('nomoney', 'No money', ['Try with no cash.'], 'The purchase is refused.'),
    ],
  },
  {
    id: 'dook-energy', name: 'Junk Energy Drinks', group: 'business', state: 'live',
    about: 'Five Junk drinks that restore thirst and give a stamina buff for 2 to 10 minutes.',
    setup: ['Buy the drinks from a vending machine.'],
    tests: [
      t('drink', 'Drink one', ['Drink a Hunk Junk.'], 'The progress bar plays, thirst goes up and the stamina buff lasts about 10 minutes.'),
      t('tiers', 'Each drink is different', ['Try Grape Escape (weakest) and Scarboro Punch.'], 'Weaker drinks give less thirst and a shorter buff.'),
      t('cancel', 'Cancel', ['Start drinking then cancel.'], 'The drink is not used up.'),
    ],
  },
  {
    id: 'dook-fuel', name: 'Fuel & EV Charging', group: 'business', state: 'live',
    about: 'Pump display with 95/98 grades, EV charging you can walk away from, jerry cans and syphoning.',
    setup: [],
    staffSetup: ['/setfuel empties or fills a car; /fuelinfo shows its fuel state.'],
    tests: [
      t('pump', 'Fill at a pump', ['Pick Unleaded 95, choose £20, pay by card.'], 'The display counts up and you are charged for what was delivered.'),
      t('super', 'Super 98', ['Fill with Super 98.'], 'It costs 1.5x and the button shows the range/engine wear bonus.'),
      t('kiosk', 'Pay in kiosk', ['Pick "Pay in kiosk".'], 'You pay at the kiosk and the fuel is released.'),
      t('ev', 'EV charging', ['Plug in an EV, start charging, walk away, come back and check status.'], 'The cable stays attached, charging slows above 80%, and unused money is refunded at the end.'),
      t('pulled', 'Drive off while charging', ['Drive away while plugged in.'], 'The session ends and the cable comes off.'),
      t('jerry', 'Jerry can', ['Fill a jerry can and use it on a car.'], 'Fuel moves from the can to the car.'),
      t('syphon', 'Syphon', ['Syphon fuel from a car with the kit.'], 'The kit fills and the car loses fuel.'),
      t('hud', 'HUD gauge', ['Drive until the fuel drops.'], 'The HUD fuel gauge drops in step.'),
    ],
  },
  {
    id: 'dook-rentals', name: 'Vehicle Hire', group: 'business', state: 'untested',
    about: 'Stonebridge Vehicle Hire: five vehicles, a deposit paid back on return, three branches.',
    setup: [],
    staffSetup: ['/hireplace <branch> desk|bay N moves desks and bays; /hiretime <minutes> shortens a hire.'],
    tests: [
      t('desk', 'Hire desk', ['Talk to the desk at a branch.'], 'The screen shows Faggio, Bati, Blista, Asterope and Bison with a preview in the bay.'),
      t('hire', 'Hire a vehicle', ['Sign for a Blista.'], 'Hire + deposit are charged and a HIRE#### car appears in the bay.'),
      t('return', 'Return it', ['Drive it back to a branch and return it.'], 'The deposit is paid back.'),
      s('late', 'Late return', ['Use /hiretime 1 then return late.'], 'The late screen shows and the deposit is handled as configured.'),
      s('crash', 'Crash/restart safety', ['Hire, then restart the server before returning.'], 'The deposit is handled on next login (not lost).'),
    ],
  },
  {
    id: 'dook-farming', name: 'Grapeseed Farming', group: 'business', state: 'untested',
    about: 'Rent a field, plough, sow and harvest with a tractor, then sell to the market and restaurants.',
    setup: [],
    staffSetup: ['Mark fields with /farmfield and move spots with /farmplace (Debug on). /farmskip speeds up growth.'],
    tests: [
      t('rent', 'Rent a field', ['Rent a field at Grapeseed and add a partner.'], 'Rent is charged by bed area and the partner can work it.'),
      t('tractor', 'Hire a tractor', ['Hire tractor2 with the cultivator.'], 'It spawns in the yard with the right attachment.'),
      t('plough', 'Plough and sow', ['Plough each bed then sow seed.'], 'Beds change state and seed sacks are used.'),
      t('water', 'Sprinklers', ['Run the sprinklers.'], 'Crops show as watered.'),
      t('grow', 'Offline growth', ['Log out for a while and come back.'], 'Crops have grown.'),
      t('harvest', 'Harvest and pack', ['Harvest with the grain trailer and pack the produce.'], 'You get the right sacks/crates (farm_sack_potato, farm_crate_tomato...).'),
      t('sell', 'Sell to market', ['Sell packs at the Vespucci market.'], 'You get £2.40–£3.00 per item.'),
      t('orders', 'Restaurant orders', ['Fill a restaurant order posted by a manager (/produceorders).'], 'You are paid from the restaurant\'s account.'),
      t('mill', 'Grapeseed mill', ['Take wheat to the mill.'], 'You get flour.'),
      t('handback', 'Hand back the tractor', ['Hand the tractor back away from the bay.'], 'You are asked before the deposit is kept.'),
    ],
  },

  // ------------------------------------------------------------------ LEGAL JOBS
  {
    id: 'dook-deliveries', name: 'Parcel Deliveries', group: 'jobs', state: 'live',
    about: 'Van delivery job with XP levels that raise the pay.',
    setup: ['/deliveryxp shows your level.'],
    tests: [
      t('start', 'Start the job', ['Talk to the depot ped and start.'], 'A van spawns and the first drop is marked.'),
      t('deliver', 'Deliver packages', ['Grab a package from the van and hand it over.'], 'Each drop pays and the next one is marked.'),
      t('xp', 'XP', ['Finish several drops and check /deliveryxp.'], 'XP goes up and pay rises with level.'),
      t('clockoff', 'Clock off', ['Clock off and get paid.'], 'The van is removed and pay arrives.'),
    ],
  },
  {
    id: 'dook-taxijob', name: 'Buber (Taxi)', group: 'jobs', state: 'live',
    about: 'Ride-hailing phone app: drivers take NPC and player rides, customers book and rate.',
    setup: ['The driver lends the taxi job below. A second tester can book a ride as the passenger.'],
    tests: [
      t('job', 'Get the job and a car', ['With the taxi job, request a Buber EV.'], 'The car spawns.'),
      t('npc', 'NPC ride', ['Turn Driver Mode on and accept an NPC ride.'], 'The NPC gets in, you drive to the destination and are paid.'),
      t('player', 'Player ride', ['A player books a ride; the driver accepts.'], 'The passenger sees the driver coming, the fare is charged at the end.'),
      t('rating', 'Rating', ['Passenger rates the driver.'], 'The rating shows on the driver\'s profile.'),
      t('cancel', 'Cancel ride', ['Cancel a booked ride.'], 'Both sides are told and nobody is charged.'),
      t('return', 'Return the cab', ['Return the cab.'], 'The car is removed.'),
    ],
  },
  {
    id: 'dook-securityjob', name: 'Bastion Cash in Transit', group: 'jobs', state: 'untested',
    about: 'Crew security van job: book a route at Bastion Control, collect bags from ATMs, banks and shops, get graded pay.',
    setup: ['Make a yPhone group of 2–4 players. The leader books the route.'],
    tests: [
      t('control', 'Bastion Control', ['Leader talks to the depot NPC.'], 'The map screen opens with routes for your grade.'),
      t('book', 'Book a route', ['Book a route.'], 'The van spawns and stops show on the map; nobody else can take that route.'),
      t('bags', 'Collect bags', ['Collect from an ATM, a branch and a shop.'], 'Bags are carried one at a time and must be near the van to load.'),
      t('stops', 'Stop positions', ['Visit each stop on the route.'], 'Every stop is reachable and in the right place (note any wrong ones).'),
      t('payslip', 'Payslip', ['Finish the route on time with a clean van.'], 'The docket shows bonuses and pay goes to every crew member\'s bank.'),
      t('damage', 'Damage deduction', ['Finish a route with a damaged van.'], 'The payslip shows a deduction.'),
      t('grade', 'Grade progress', ['Finish several routes.'], 'XP rises and higher-grade routes unlock.'),
    ],
  },

  // ------------------------------------------------------------------ LEISURE & PROPERTY
  {
    id: 'dook-casino', name: 'Diamond Casino', group: 'leisure', state: 'live',
    about: 'Chips cashier, Lucky Wheel, four slot machines, and the bar.',
    setup: ['Bring some money for chips.'],
    staffSetup: ['/casinochips gives chips, /casinotp teleports in, /wheelcal parks a wheel segment at the pointer.'],
    tests: [
      t('cashier', 'Buy and cash out chips', ['Buy chips at the cashier, then cash some out.'], 'Money and chips match 1:1.'),
      t('wheel', 'Lucky Wheel', ['Spin the Lucky Wheel.'], 'The cost is taken, the physical wheel spins, and the prize matches the wedge under the pointer.'),
      s('wheel-car', 'Wheel vehicle prize', ['Force a vehicle win if possible.'], 'The car appears in the casino garage.'),
      t('slots-gates', 'Golden Gates slot', ['Play Golden Gates with and without ante.'], 'Chips go down by the bet and wins are paid; the balance matches after closing.'),
      t('slots-others', 'Orchard, Kennel, Dockside slots', ['Play each of the other three slots.'], 'They play and pay. Note: these still run their maths in the browser.'),
      t('bar', 'Bar', ['Order a drink and redeem a drinks voucher.'], 'You pay cash for the drink and the voucher turns into champagne.'),
      t('esc', 'Escape out', ['Press Esc in each screen.'], 'You are never left frozen.'),
    ],
  },
  {
    id: 'dook-racing', name: 'Gridline Racing', group: 'leisure', state: 'live',
    about: 'Racing tablet, in-world track creator, lobbies, DRS ratings, earnings and daily competitions.',
    setup: ['Use the racingtablet item or /racing.'],
    staffSetup: ['/gencomps generates competitions now. Verifying a track needs admin.'],
    tests: [
      t('tablet', 'Tablet opens', ['Open the tablet.'], 'Tracks, leaderboard and competitions load.'),
      t('create', 'Create a track', ['Use the creator to place a start, checkpoints and finish, then save.'], 'The start/finish gantry appears and the track saves.'),
      t('practice', 'Practice run', ['Run the track in practice.'], 'Checkpoints and lap time work.'),
      t('lobby', 'Multiplayer race', ['Two players join a lobby and race.'], 'The countdown syncs, positions show live, and results save.'),
      t('rating', 'DRS rating', ['Finish a competition race.'], 'DRS changes for winner and loser.'),
      t('earnings', 'Earnings', ['Place in a paid race.'], 'Prize money is paid.'),
      t('comps', 'Daily competitions', ['Sign up to a generated competition.'], 'You are registered and told when it starts.'),
    ],
  },
  {
    id: 'dook-jewellery', name: 'Jewellery', group: 'leisure', state: 'live',
    about: 'Wear rings, necklaces, earrings and watches for buffs. They wear down and can be repaired at the jeweller.',
    setup: ['/jewellery opens the menu.'],
    tests: [
      t('wear', 'Wear a piece', ['Put on a ring from the inventory jewellery row.'], 'It appears on the character and the buff chip shows.'),
      t('set', 'Set bonus', ['Wear 2 to 5 pieces.'], 'The set bonus increases.'),
      t('degrade', 'Wear and tear', ['Wear for a while.'], 'Condition drops, and below 40 the effect is reduced.'),
      t('repair', 'Repair', ['Repair at the jeweller in Rockford Hills.'], 'Condition is restored for £50 a point.'),
      t('broken', 'Broken', ['Let a piece reach 0.'], 'It comes off automatically.'),
    ],
  },
  {
    id: 'dook-shells', name: 'Brickwell Planner (Shells)', group: 'leisure', state: 'dev', staff: true,
    about: 'Admin shell builder for property interiors, saved straight into nolag properties.',
    setup: ['Admin only: /shellcreator. Reconnect after any model rebuild.'],
    tests: [
      t('open', 'Register opens', ['Run /shellcreator.'], 'The list of shells shows with thumbnails.'),
      t('build', 'Build a room', ['Draw floor, walls, a door and a window.'], 'Pieces appear, undo works, and G walks through.'),
      t('furniture', 'Furniture', ['Place furniture with B, rotate and copy.'], 'It sits on the floor and doesn\'t clip walls.'),
      t('save', 'Save and use in a house', ['Save the shell and enter it through a property.'], 'The interior loads and you land at the door.'),
      t('blueprint', 'Blueprint code', ['Copy a blueprint and import it.'], 'The copy matches the original.'),
      t('check', 'Shellcheck', ['Run /shellcheck in a saved shell.'], 'It reports 0 misplaced pieces.'),
    ],
  },

  // ------------------------------------------------------------------ STAFF & DEV
  {
    id: 'dook-admin', name: 'Admin Menu', group: 'dev', state: 'live', staff: true,
    about: 'All-in-one admin menu: players, vehicles, teleports, weather, world tools, reports and warnings.',
    setup: ['Admin permission needed. /admin opens it.'],
    tests: [
      t('open', 'Menu opens', ['/admin.'], 'The menu opens with the search bar.'),
      t('players', 'Player actions', ['Give money, set job, give item to a player.'], 'Each change applies to the right player.'),
      t('revive', 'Revive/kill/heal', ['Use revive, kill and heal on a player.'], 'They go through EMS properly.'),
      t('vehicle', 'Spawn vehicle', ['Spawn a car by name; use /admincar on it.'], 'It spawns and saves to your garage.'),
      t('tp', 'Teleports', ['Teleport to a player, to waypoint, bring a player.'], 'All work.'),
      t('weather', 'Weather and time', ['Change weather, time, blackout.'], 'It changes for everyone.'),
      t('noclip', 'Noclip', ['/noclip.'], 'You fly and land safely.'),
      t('reports', 'Reports', ['A player uses /report; admin replies with /reportr.'], 'The admin sees it and the reply reaches the player.'),
      t('warn', 'Warnings', ['/warn a player, /checkwarns, /delwarn.'], 'Warnings are saved and removed.'),
      t('perms', 'Permission guard', ['A non-admin tries /admin.'], 'Refused.'),
    ],
  },
  {
    id: 'dook-dutyzones', name: 'Duty Zones', group: 'core', state: 'live',
    about: 'Geofenced workplaces: walking into the zone puts you on duty for that job and leaving takes you off. (Not used for EMS.)',
    setup: ['Lend yourself the police job below (staff can tell you if another job has a zone).'],
    staffSetup: ['/createdutyzone, /dutyzonepoint, /dutyzonefinish, /listdutyzones, /deletedutyzone.'],
    tests: [
      s('create', 'Create a zone', ['Create a zone with at least 3 points.'], 'It saves and shows in /listdutyzones.'),
      t('enter', 'Enter the zone', ['With the job but off duty, walk into its zone.'], 'You go on duty with a notice.'),
      t('leave', 'Leave the zone', ['On duty, walk out of the zone.'], 'You go off duty with a notice.'),
      t('inside', 'Stay inside', ['On duty, stay inside.'], 'You stay on duty.'),
      t('ems', 'EMS not affected', ['On duty as EMS, leave the hospital.'], 'You stay on duty.'),
      s('delete', 'Delete', ['/deletedutyzone.'], 'The zone is removed.'),
    ],
  },
];
