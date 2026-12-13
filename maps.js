// Hand-made original maps. Coordinates in meters; spawn0 is the attacking side, spawn1 defends next to the sites.
// tdm:0|1 marks an extra TDM spawn cluster for that team. Lanes dog-leg so no spawn sees into the other.
const A=(id,label,x0,z0,x1,z1,o={})=>({id,label,x0,z0,x1,z1,y:0,thick:.35,...o})
const L=(a,b,kind,x0,z0,x1,z1,o={})=>({a,b,kind,x0,z0,x1,z1,...o})
const P=(kind,x,z,w,d,h,o={})=>({kind,x,z,w,d,h,...o})
const UP=3.3

// Inside a giant toy chest. A: Block Castle (courtyard, gatehouse, the rampart over the attackers' way in, with drops
// into the courtyard and onto Domino Row). B: Toy Garage (car park tower, car wash, spray booth). Domino Row is the
// quick, exposed mid-to-A rotation. Area `deco` dresses floors and walls (docs/RENO.md).
const toybox={name:'Toy Box',theme:'toybox',wall:3.6,
 areas:[
  A('lid','Toy Lid',-12,30,12,40,{tag:'spawn0'}),
  A('hingeW','West Hinge',-26,30,-12,36,{tdm:0}),
  A('hingeE','East Hinge',12,30,28,36,{tdm:0}),
  A('alley','Alphabet Alley',-34,-8,-26,36,{deco:{wall:'letters'}}),
  A('top','Spinning Top Hall',28,-6,36,36,{deco:{wall:'domino'}}),
  A('marble','Marble Lane',-5,4,0,30,{deco:{wall:'domino',paint:{color:0x62dbff,frac:.3,from:.1,to:.35}}}),
  A('mid','Crayon Plaza',-8,-12,8,4,{tag:'mid',deco:{wall:'letters',paint:{color:0x2fb84c,frac:.45,from:.2,to:.8,side:'n',style:'scribble'}}}),
  A('bridge','Rampart',-34,-12,-8,-8,{y:UP,rail:true,deco:{floor:0xd99a7a}}),
  A('domino','Domino Row',-26,-8,-8,-2,{deco:{wall:'domino'}}),
  A('train','Car Wash',8,-12,22,-6,{deco:{floor:0xcfe3f5,wall:'domino',paint:{color:0x62dbff,frac:.5,from:0,to:1}}}),
  A('fort','Castle Courtyard',-38,-30,-22,-8,{tag:'siteA',deco:{floor:0xf6b9a8,wall:'letters',paint:{color:0xb3261e,frac:.55,from:0,to:1}}}),
  A('pit','Toy Garage',22,-30,38,-6,{tag:'siteB',deco:{floor:0xb9c3cf,wall:'domino',accent:0x8d96a0,paint:{color:0x8d96a0,frac:.35,from:.5,to:1},stripes:0xffd23f}}),
  A('glue','Gatehouse',-22,-38,-8,-26,{tdm:1,deco:{floor:0xf0c7b9,wall:'letters',paint:{color:0xb3261e,frac:.55,from:0,to:1}}}),
  A('paint','Spray Booth',8,-38,22,-26,{tdm:1,deco:{floor:0xd4dbe4,wall:'domino',paint:{color:0xff6fae,frac:.6,from:.2,to:.8}}}),
  A('ink','Ink Well',3,-34,8,-12,{deco:{wall:'domino'}}),
  A('case','Pencil Case',-8,-44,8,-34,{tag:'spawn1'}),
 ],
 links:[
  L('lid','hingeW','open',-12,31,-12,35),
  L('lid','hingeE','open',12,31,12,35),
  L('hingeW','alley','open',-26,30.5,-26,35.5),
  L('hingeE','top','open',28,30.5,28,35.5),
  L('lid','marble','open',-4.5,30,-.5,30),
  L('marble','mid','open',-4.5,4,-.5,4),
  L('alley','fort','open',-33,-8,-27,-8),
  L('domino','fort','open',-25.5,-8,-22.5,-8),
  L('top','pit','open',29,-6,35,-6),
  L('mid','bridge','ramp',-8,-12,-2,-9,{label:'Ruler Ramp'}),
  L('bridge','fort','drop',-33,-12,-23,-12),
  L('bridge','domino','drop',-20,-8,-10,-8),
  L('alley','domino','open',-26,-7,-26,-3),
  L('domino','mid','open',-8,-7,-8,-3),
  L('mid','train','door',8,-11,8,-9),
  L('train','pit','door',22,-11,22,-9),
  L('mid','ink','open',3.5,-12,7.5,-12),
  L('ink','case','open',3.5,-34,7.5,-34),
  L('case','glue','open',-8,-37.5,-8,-34.5),
  L('glue','fort','open',-22,-29.5,-22,-26.5),
  L('case','paint','open',8,-37.5,8,-34.5),
  L('paint','pit','open',22,-29.5,22,-26.5),
 ],
 props:[
  P('crayon',-6,.5,.9,.9,4.5,{color:0xf23222}),P('crayon',6,-1,.9,.9,4.5,{color:0x2fb84c}),P('crayon',-4,-5,.9,.9,4.5,{color:0xffc61a}),
  P('washlane',15,-9.075,13.3,2.4,.04),
  P('book',-32.5,14,2,1.6,1.1),P('book',-32.6,14,1.8,1.4,.5,{y:1.1}),
  P('cup',33.5,10,1.6,1.6,1.3),P('book',-17,-2.92,1.6,1.2,1),P('domino',-12,-3.2,.55,1.7,3.3),
  // A: Block Castle. The keep stands along the courtyard's back (-z, compass north) wall, a tower in the +z west corner;
  // the gatehouse has its own tower and a raised portcullis over the courtyard door; battlements on the rampart.
  P('keep',-33.6,-27,8.2,5.6,8,{color:0xd8321f}),P('tower',-36.6,-15,2,2,4.5),
  P('block',-35,-20,1.4,1.4,1.4,{label:'A'}),P('block',-24.5,-15,1.4,1.4,1.4,{label:'B'}),P('block',-24.5,-15,1.4,1.4,1.4,{y:1.4,label:'C'}),
  P('portcullis',-22,-28,.3,3.4,1.2,{y:2.4,ghost:true}),P('tower',-21,-31.4,2,2,4.5),
  P('portcullis',-8,-36,.3,3.4,1.2,{y:2.4,ghost:true}),P('pennant',-9,-34,.2,.2,4,{color:0xd8321f,flip:true}),P('pennant',-9,-37.6,.2,.2,4,{color:0xd8321f,flip:true}),
  P('battlement',-32.75,-8.5,2.4,.5,1.1,{y:UP}),P('battlement',-21,-11.6,3,.5,1.1,{y:UP}),P('battlement',-31.9,-11.6,2.2,.5,1.1,{y:UP}),
  // B: Toy Garage. The car park tower fills the east half; cars and cones for cover. Car Wash: a car between
  // brushes either side of the lane. Spray Booth: paint cans in the corners.
  P('carpark',35.625,-19.825,4.05,19.65,7),P('car',23.2,-17.5,1.3,2.4,1,{color:0x1f8be0}),P('car',29.5,-27.3,2.4,1.3,1,{color:0xffc61a}),
  P('cone',33.1,-10.6,.6,.6,.9),P('cone',33.1,-14.6,.6,.6,.9),P('cone',27.6,-27.3,.6,.6,.9),P('cone',23.2,-15.6,.6,.6,.9),
  P('car',15,-7.05,2.4,1.3,1,{color:0xf23222}),P('brush',13,-7.05,1.4,1.4,3),P('brush',17,-7.05,1.4,1.4,3),
  P('brush',13,-11.025,1.4,1.25,3),P('brush',17,-11.025,1.4,1.25,3),
  P('paintcan',20.6,-37,1.2,1.2,1.2,{color:0xff6fae}),P('paintcan',18.6,-37,1.2,1.2,1.2,{color:0x62dbff}),P('paintcan',9.4,-37.05,1.2,1.2,1.2,{color:0xffc61a}),P('car',20.2,-34.9,1.3,2.4,1,{color:0xff6fae}),
 ]}

// A backyard. A: Dino Dig (a T-rex skeleton lying in the sandbox, the fossil tent leading in). B: Pedal-Car Garage
// (the shed grown into a garage, the chalk race lane and the petrol pump). The Treehouse Deck sits on posts over the
// Patio lane; stairs climb beside the patio, a drop exits toward the lawn.
const yard={name:'Backyard',theme:'yard',wall:3.6,
 areas:[
  A('drive','Driveway',-48,-10,-38,10,{tag:'spawn0'}),
  A('gateN','North Gate',-44,-26,-38,-10,{tdm:0}),
  A('gateS','South Gate',-44,10,-38,26,{tdm:0}),
  A('hose','Garden Hose Lane',-38,-26,14,-20),
  A('fence','Race Lane',-38,20,14,26,{deco:{floor:0x9ba5b1}}),
  A('steps','Patio Steps',-38,-1,-26,4),
  A('stairs','Treehouse Stairs',-38,-4,-26,-1),
  A('patio','Patio',-26,-4,-6,4),
  A('deck','Treehouse Deck',-26,-4,-10,4,{y:UP,rail:true}),
  A('lawn','Picnic Lawn',-6,-10,10,10,{tag:'mid'}),
  A('picnic','Picnic Path',2,-20,8,-10),
  A('bird','Birdbath Path',2,10,8,20),
  A('cloth','Clothesline',10,5,30,10),
  A('porch','Back Porch',30,-10,40,10,{tag:'spawn1'}),
  A('gutter','Fossil Tent',30,-22,36,-10,{tdm:1,roof:5.5,deco:{floor:0xe6d3b0,roof:'canvas',wall:'canvas'}}),
  A('compost','Petrol Pump',30,10,36,22,{tdm:1,deco:{floor:0xb9c3cf,paint:{color:0xf23222,frac:.4,from:0,to:1}}}),
  A('sand','Dino Dig',14,-38,34,-22,{tag:'siteA',deco:{floor:0xf1d08a,paint:{color:0xa0683c,frac:.5,from:0,to:1}}}),
  A('shed','Garage',14,22,34,38,{tag:'siteB',deco:{floor:0xb9c3cf,accent:0x8d96a0,paint:{color:0x8d96a0,frac:.35,from:.5,to:1},stripes:0xffd23f}}),
 ],
 links:[
  L('drive','gateN','open',-44,-10,-38,-10),
  L('drive','gateS','open',-44,10,-38,10),
  L('gateN','hose','open',-38,-25.5,-38,-20.5),
  L('gateS','fence','open',-38,20.5,-38,25.5),
  L('drive','steps','open',-38,-.5,-38,3.5),
  L('steps','stairs','open',-37.5,-1,-34.5,-1),
  L('steps','patio','open',-26,-.5,-26,3.5),
  L('stairs','deck','stairs',-34,-4,-26,-1,{label:'Treehouse Stairs'}),
  L('deck','patio','drop',-10,-3,-10,3),
  L('patio','lawn','open',-6,-3,-6,3),
  L('hose','sand','open',14,-25.5,14,-22.5),
  L('fence','shed','open',14,22.5,14,25.5),
  L('lawn','picnic','open',2.5,-10,7.5,-10),
  L('picnic','hose','open',2.5,-20,7.5,-20),
  L('lawn','bird','open',2.5,10,7.5,10),
  L('bird','fence','open',2.5,20,7.5,20),
  L('lawn','cloth','open',10,5.5,10,9.5),
  L('cloth','porch','open',30,5.5,30,9.5),
  L('porch','gutter','open',30.5,-10,35.5,-10),
  L('gutter','sand','open',30.5,-22,33.5,-22),
  L('porch','compost','open',30.5,10,35.5,10),
  L('compost','shed','open',30.5,22,33.5,22),
 ],
 props:[
  ...[[-25.6,-3.7],[-25.6,3.7],[-10.4,-3.7],[-10.4,3.7],[-18,-3.7],[-18,3.7]].map(([x,z])=>P('post',x,z,.4,.4,UP-.35)),
  P('table',-3,6.5,3.2,1.8,.8),P('bench',-3,8.6,3.2,.5,.45),
  // A: Dino Dig. The T-rex lies along the sandbox's back half: skull at the east end (seen from both doors), its neck
  // rising to the backbone high overhead (ghost), ribs arching in over the back half, eggs and a spade at the tail.
  // The Fossil Tent: finds on show along its striped canvas walls, the middle kept clear for spawns.
  P('sandbox',24,-30,7,6,.3),P('trex-skull',32.05,-34.6,3.1,2.2,2.6),P('trex-spine',23.3,-34.6,14.6,1.4,1.2,{y:4.2,ghost:true}),
  ...[18.5,20.5,27.5,29.5].map(x=>P('trex-rib',x,-32.4,.7,.7,5)),...[18.5,20.5,22.5,25,27.5,29.5].map(x=>P('trex-rib',x,-36.9,.7,.7,5)),
  P('egg',15.3,-36.6,1,1,1.2),P('egg',16.5,-37.2,.9,.9,1),
  P('spade',16.6,-35,.6,.4,1.6),
  P('fossil',35.23,-12.2,.9,2,.9,{variant:'slab'}),P('fossil',35.23,-20.6,.9,1.6,.8,{variant:'bones'}),
  P('fossil',30.77,-20.2,.9,1.8,.9,{variant:'slab'}),P('egg',30.82,-12,1,1,1.2),
  // B: Pedal-Car Garage in the shed yard's south-east corner, pedal car out front; pumps on the compost path.
  P('garage',30.525,32.525,6.05,10.05,5),P('pedalcar',24.9,34.5,2.6,1.6,1.1,{flip:true}),
  P('cone',15.4,27.5,.6,.6,.9),P('cone',15.4,33,.6,.6,.9),P('cone',16.2,36.8,.6,.6,.9),
  P('chalk',-12,21.6,48,.3,.02),P('chalk',-12,24.4,48,.3,.02),P('chalk',8,23,.6,2.5,.02,{variant:'finish'}),P('chalk',-34,23,.6,2.5,.02,{variant:'finish',color:0xffc61a}),
  P('cone',-34,20.6,.6,.6,.9),P('cone',-34,25.4,.6,.6,.9),
  P('pump',35.1,11.6,1,1.4,2),P('pump',35.1,21,1,1.4,2,{color:0x1f8be0,flip:true}),
  P('hose',-12,-24.5,40,.3,.08),P('pot',-20,-25.4,.9,.9,1),P('pot',8,-25.4,.9,.9,1),
  P('plank',-14,25.6,3,.5,1.2),P('plank',-28,20.4,3,.5,1.2),
  P('basket',20,5.6,1,.8,.7),P('pot',38.6,-8.5,.9,.9,1),P('pot',38.6,8.5,.9,.9,1),
 ]}

// A kid's bedroom floor. A: Dollhouse Tea Party (an open-fronted dollhouse spanning its hall and the parlour, with
// the kitchen behind). B: Space Camp (launch pad, mission control). The Top Bunk is the Launch Gantry over the
// defenders' cross-corridor: a ramp climbs to it from mid, and drops land in both halls next to the sites.
// Under the bunk is the low, dark rotate.
const bunk={name:'Bunk Room',theme:'toybox',wall:3.6,
 areas:[
  A('rug','Welcome Rug',-10,30,10,40,{tag:'spawn0'}),
  A('shoeW','Shoe Pile',-28,30,-10,36,{tdm:0}),
  A('shoeE','Slipper Row',10,30,28,36,{tdm:0}),
  A('sock','Sock Drawer',-36,-10,-28,36),
  A('lego','Lego Road',28,-10,36,36),
  A('blanket','Blanket Fold',-6,8,-1,30),
  A('floor','Rug Middle',-10,-8,10,8,{tag:'mid'}),
  A('train','Toy Train Bend',-28,-4,-10,2),
  A('crate','Crate Corner',10,-4,28,2),
  A('bunk','Launch Gantry',-10,-14,10,-8,{y:UP,rail:true,deco:{floor:0xc0c7d8}}),
  A('under','Under the Bunk',-10,-20,10,-8),
  A('hallA','Dollhouse Hall',-22,-20,-10,-8,{deco:{floor:0xf3d3e3,wall:'wallpaper',accent:0xd0408a}}),
  A('hallB','Mission Control',10,-20,22,-8,{deco:{floor:0xc9d3f5,wall:'panel',accent:0x2b3a8f}}),
  A('dolls','Parlour',-38,-30,-22,-10,{tag:'siteA',deco:{floor:0xf9c8dc,wall:'wallpaper',accent:0xd0408a}}),
  A('race','Launch Pad',22,-30,38,-10,{tag:'siteB',deco:{floor:0xb8c2f0,wall:'panel',accent:0x2b3a8f}}),
  A('binA','Kitchen',-22,-38,-8,-26,{tdm:1,deco:{floor:0xfde2c8,wall:'wallpaper',accent:0xff8a1f}}),
  A('binB','Laundry Basket',8,-38,22,-26,{tdm:1,deco:{wall:'domino',paint:{color:0x2b3a8f,frac:.5,from:0,to:1}}}),
  A('shelf','Shoe Shelf',2,-34,7,-20),
  A('closet','Closet',-8,-46,8,-34,{tag:'spawn1'}),
 ],
 links:[
  L('rug','shoeW','open',-10,30.5,-10,35.5),
  L('rug','shoeE','open',10,30.5,10,35.5),
  L('shoeW','sock','open',-28,30.5,-28,35.5),
  L('shoeE','lego','open',28,30.5,28,35.5),
  L('rug','blanket','open',-5.5,30,-1.5,30),
  L('blanket','floor','open',-5.5,8,-1.5,8),
  L('sock','dolls','open',-35,-10,-29,-10),
  L('lego','race','open',29,-10,35,-10),
  L('sock','train','open',-28,-3,-28,1),
  L('train','floor','open',-10,-3,-10,1),
  L('lego','crate','open',28,-3,28,1),
  L('crate','floor','open',10,-3,10,1),
  L('floor','bunk','ramp',4,-8,9,-2,{label:'Pillow Ramp'}),
  L('floor','under','open',-9,-8,-5,-8),
  L('bunk','hallA','drop',-10,-13.5,-10,-8.5),
  L('bunk','hallB','drop',10,-13.5,10,-8.5),
  L('under','hallA','open',-10,-19.5,-10,-15.5),
  L('under','hallB','open',10,-19.5,10,-15.5),
  L('hallA','dolls','open',-22,-19,-22,-11),
  L('hallB','race','open',22,-19,22,-11),
  L('under','shelf','open',2.5,-20,6.5,-20),
  L('shelf','closet','open',2.5,-34,6.5,-34),
  L('closet','binA','open',-8,-37.5,-8,-34.5),
  L('binA','dolls','open',-22,-29.5,-22,-26.5),
  L('closet','binB','open',8,-37.5,8,-34.5),
  L('binB','race','open',22,-29.5,22,-26.5),
 ],
 props:[
  P('block',6,5.4,1.4,1.4,1.4,{label:'Z'}),P('book',0,-3.5,1.6,1.2,1),
  P('crayon',-32,14,.9,.9,4.5,{color:0x2fb84c}),P('cup',32,14,1.6,1.6,1.3),
  // A: the dollhouse. Parlour: a squat giant teapot on the west wall pours toward a teacup of its set, the dolls' tea
  // table beyond, a plate dresser by the hall door, a cup carried in from the kitchen. Hall and kitchen: dressers, cups,
  // and a stove with the kettle on.
  P('teapot',-36,-25,3.3,5.6,3.3,{color:0xff9ec8}),P('teacup',-35.9,-20,1.4,1.4,1,{color:0xff9ec8}),
  P('teatable',-35.5,-15,3,5,1),P('dresser',-25.5,-10.77,3,.9,2.6,{flip:true}),P('teacup',-26.5,-28.95,1.4,1.4,1,{color:0xff9ec8}),
  P('dresser',-17,-8.77,3,.9,2.6,{flip:true}),P('teacup',-16.5,-18.95,2.8,1.4,1,{color:0xff9ec8}),
  P('stove',-15,-37.08,2,1.2,1.6),P('dresser',-21.23,-35.5,.9,3,2.6,{flip:true}),
  // B: Space Camp. The rocket stands on the pad's east side with a moon behind and a launch desk facing it; consoles
  // face into Mission Control with a globe in its corner; one desk on the Launch Gantry.
  P('rocket',35.6,-21,4,4,9),P('planet',36.3,-13,2,2,2,{color:0x8a5cf6}),P('console',34.6,-25.9,2.6,1,1.2,{flip:true}),
  P('console',15.5,-8.95,4,1.2,1.2,{flip:true}),P('console',16,-19.05,4,1.2,1.2),P('planet',20.6,-9.2,1.6,1.6,1.8,{color:0x2f7fe0}),
  P('console',-4.75,-13.1,2.6,1,1.1,{y:UP}),
 ]}

// A playground. A: Sandcastle (towers and walls in the sandpit, the moat behind). B: Pirate Cove (a ship in the
// paddling pool, the treasure cave behind). The Climbing Frame runs between the sites over the defenders' cross path:
// stairs up from the back step, a slide down to the swings, drops into both sites.
const park={name:'Playground',theme:'yard',wall:3.6,
 areas:[
  A('gate','Front Gate',-10,34,10,44,{tag:'spawn0'}),
  A('bikeW','Bike Rack',-28,34,-10,40,{tdm:0}),
  A('bikeE','Scooter Park',10,34,28,40,{tdm:0}),
  A('hedge','Hedge Row',-36,-12,-28,40),
  A('stones','Stepping Stones',28,-12,36,40),
  A('grass','Long Grass',1,10,6,34),
  A('swings','Swing Set',-12,-14,8,10,{tag:'mid'}),
  A('slideBay','Slide Bay',8,-14,12,-2),
  A('seesaw','Seesaw',-28,0,-12,6),
  A('tunnel','Crawl Tunnel',8,0,28,6),
  A('frame','Climbing Frame',-22,-26,22,-14,{y:UP,rail:true}),
  A('below','Under the Frame',-22,-26,22,-14),
  A('sand','Sandcastle',-40,-34,-22,-12,{tag:'siteA',deco:{floor:0xf0d9a0}}),
  A('pool','Pirate Cove',22,-34,40,-12,{tag:'siteB',deco:{floor:0x9fd6e8,paint:{color:0x0f8a8a,frac:.35,from:0,to:1}}}),
  A('step','Back Step',4,-38,8,-26),
  A('ladder','Frame Ladder',-3,-38,3,-26),
  A('benchW','Moat',-22,-42,-8,-30,{tdm:1,deco:{floor:0xe6cf96}}),
  A('benchE','Treasure Cave',8,-42,22,-30,{tdm:1,deco:{floor:0xd8c79a,paint:{color:0x6b4a2b,frac:1,from:0,to:1}}}),
  A('kitchen','Kitchen Door',-8,-48,8,-38,{tag:'spawn1'}),
 ],
 links:[
  L('gate','bikeW','open',-10,34.5,-10,39.5),
  L('gate','bikeE','open',10,34.5,10,39.5),
  L('bikeW','hedge','open',-28,34.5,-28,39.5),
  L('bikeE','stones','open',28,34.5,28,39.5),
  L('gate','grass','open',1.5,34,5.5,34),
  L('grass','swings','open',1.5,10,5.5,10),
  L('hedge','sand','open',-35,-12,-29,-12),
  L('stones','pool','open',29,-12,35,-12),
  L('hedge','seesaw','open',-28,.5,-28,5.5),
  L('seesaw','swings','open',-12,.5,-12,5.5),
  L('stones','tunnel','open',28,.5,28,5.5),
  L('tunnel','swings','open',8,.5,8,5.5),
  L('swings','slideBay','open',8,-5.5,8,-2.5),
  L('slideBay','frame','ramp',8,-14,12,-8,{label:'Slide'}),
  L('swings','below','open',-10,-14,-6,-14),
  L('ladder','frame','stairs',-3,-32,3,-26,{label:'Frame Ladder'}),
  L('kitchen','ladder','open',-2.5,-38,2.5,-38),
  L('frame','sand','drop',-22,-19.5,-22,-14.5),
  L('frame','pool','drop',22,-19.5,22,-14.5),
  L('below','sand','open',-22,-25.5,-22,-21.5),
  L('below','pool','open',22,-25.5,22,-21.5),
  L('step','below','open',4.5,-26,7.5,-26),
  L('kitchen','step','open',4.5,-38,7.5,-38),
  L('kitchen','benchW','open',-8,-41.5,-8,-38.5),
  L('benchW','sand','open',-22,-33.5,-22,-30.5),
  L('kitchen','benchE','open',8,-41.5,8,-38.5),
  L('benchE','pool','open',22,-33.5,22,-30.5),
 ],
 props:[
  ...[[-21.4,-25.6],[-21.4,-14.4],[21.4,-25.6],[21.4,-14.4],[-9,-25.6]].map(([x,z])=>P('post',x,z,.4,.4,UP-.35)),
  P('post',-2,-6,.3,.3,2.6),P('post',2,-6,.3,.3,2.6),
  // A: Sandcastle. The big tower in the south-west corner, a smaller one by the hedge door, a wall between them along
  // the west side and another along the south; a third tower guards the south-east. Moat, buckets, spade behind.
  P('sandbox',-31,-23,7,6,.3),P('castletower',-37,-30.5,5,5,6),P('castletower',-38.2,-15.5,3,3,5,{door:'x+'}),
  P('castlewall',-38.9,-23,1.6,15,2),P('castlewall',-32,-32.6,10,1.6,2),P('castletower',-27,-32.4,2.6,2.6,4),
  P('moat',-37.2,-22.5,1.6,10.6,.05),P('moat',-31.35,-30.9,5.9,1.6,.05),P('spade',-35.9,-17.5,.6,.4,1.6),P('bucket',-35.9,-14.1,.8,.8,.9,{color:0x2f7fe0}),
  // The moat flows from the south-east tower out through the door into the Moat room, ending at a half-built tower.
  P('moat',-18.55,-31.9,13.9,2,.05),P('castletower',-10.6,-32.2,1.8,1.8,2.4,{door:'x-'}),
  P('bucket',-8.9,-33.6,.8,.8,.9,{color:0xe8402f}),P('bucket',-11.4,-34.4,.8,.8,.9,{color:0x2f7fe0}),P('spade',-10,-34.6,.4,.6,1.6),
  P('bucket',-21.1,-35.3,.8,.8,.9,{color:0xf2b51c}),P('bucket',-19.9,-35.8,.8,.8,.9,{color:0xe8402f}),P('spade',-21.2,-36.7,.4,.6,1.6),
  // B: Pirate Cove. The ship lies along the pool's east side: hull with its bow in the far corner, a raised stern
  // castle (its own taller piece, part:'stern') by the Stepping Stones door, main mast and foremast, a gangplank off
  // the waist (clear of the B plant disc) with cargo barrels by the hull; a trail of barrels leads to the treasure
  // cave, where the chest sits against the back wall with a stack of barrels beside it.
  P('ship',37.15,-25.75,5.1,12.5,1.8),P('ship',37.15,-17.25,5.1,4.5,2.9,{part:'stern'}),
  P('mast',37.2,-23.5,.8,.8,7),P('mast',37.2,-28.6,.7,.7,5.6),P('gangplank',31.6,-26.7,6,1,.15),
  P('barrel',38.6,-13.4,1.2,1.2,1.4),P('barrel',33.7,-18.8,1.2,1.2,1.4),P('barrel',33.8,-28.5,1.2,1.2,1.4),P('barrel',25.5,-33,1.2,1.2,1.4),
  P('chest',19.1,-40.75,2.4,1.6,1.2),P('barrel',20.95,-40.95,1.2,1.2,1.4),P('barrel',20.95,-40.95,1.2,1.2,1.4,{y:1.4}),P('barrel',20.95,-39.3,1.2,1.2,1.4),
  P('barrel',9.5,-31.2,1.2,1.2,1.4),P('barrel',20.8,-35.5,1.2,1.2,1.4),
  P('pot',-31.5,20,.9,.9,1),P('pot',31.5,20,.9,.9,1),P('plank',-18,5.6,3,.5,1.2),P('plank',18,.4,3,.5,1.2),
 ]}

export const maps=[{id:'toybox',name:'Toy Box',graph:toybox},{id:'yard',name:'Backyard',graph:yard},{id:'bunk',name:'Bunk Room',graph:bunk},{id:'park',name:'Playground',graph:park}]
