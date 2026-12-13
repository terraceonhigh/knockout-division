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

// The toy factory where the robots are made: every round is "quality testing". Three lanes: the Parts Warehouse to A,
// the QC Lane into the Assembly Hall (mid), and the Conveyor Line to B, whose belt runs toward B (fast one way; the
// walkway beside it is the way back). A catwalk crosses over the hall's north side: the Loading Ramp climbs to it from
// the Shrink-Wrap Tunnel, and it drops into the hall, the Primer Hall and the Paint Shop. A: Paint Shop (spray arms,
// a half-painted giant robot, drying racks). B: Packing Room (stacked toy totes, giant tape gun, shrink-wrap tunnel).
// Walls: corrugated steel everywhere (blue on the attackers' side, grey in the neutral middle, primer grey splashed
// with paint around A), cardboard around B. Floors are concrete greys, warmer near the sites.
const FAC_CONC=0xb9c3cf,FAC_BLUE=0x5b84b8,FAC_GREY=0x8d96a0,FAC_HAZ=0xffc61a
const factory={name:'Toy Factory',theme:'toybox',wall:3.6,backdrop:'factory',
 areas:[
  A('dock','Loading Dock',-12,30,12,40,{tag:'spawn0',deco:{floor:FAC_CONC,wall:'corrugated',accent:FAC_BLUE,paint:{color:0x3d4a5c,frac:.3},stripes:FAC_HAZ}}),
  A('bayW','Truck Bay',-26,30,-12,36,{tdm:0,deco:{floor:FAC_CONC,wall:'corrugated',accent:FAC_BLUE}}),
  A('bayE','Pallet Bay',12,30,28,36,{tdm:0,deco:{floor:FAC_CONC,wall:'corrugated',accent:FAC_BLUE}}),
  A('parts','Parts Warehouse',-34,-8,-26,36,{deco:{floor:0xc4cbd6,wall:'corrugated',accent:0x3d6fae}}),
  A('belt','Conveyor Line',28,-6,36,36,{belt:{dir:'z-',speed:3.5,x0:32.4,z0:-6,x1:35.4,z1:33},deco:{floor:0xaab3c0,wall:'corrugated',accent:0x6b7f99,paint:{color:FAC_HAZ,frac:.12,from:0,to:1}}}),
  A('qc','QC Lane',-6,4,0,30,{deco:{floor:0xd4dbe4,wall:'corrugated',accent:FAC_GREY,paint:{color:0x2fa860,frac:.22,from:0,to:1}}}),
  A('hall','Assembly Hall',-10,-12,10,4,{tag:'mid',deco:{floor:FAC_CONC,wall:'corrugated',accent:FAC_GREY,paint:{color:0x5d6675,frac:.3},stripes:FAC_HAZ,track:false}}),
  A('catwalk','Catwalk',-34,-12,10,-8,{y:UP,rail:true,deco:{slab:'catwalk',rail:'safety',posts:false}}),
  A('primer','Primer Hall',-26,-8,-10,-2,{deco:{floor:0xd8d2cf,wall:'corrugated',accent:0x9aa3ad,paint:{color:0xff6fae,frac:.45,from:.15,to:.7}}}),
  A('wrap','Shrink-Wrap Tunnel',10,-12,22,-4,{deco:{floor:0xd9cdb5,wall:'cardboard',paint:{color:0xcfefff,frac:.5,from:.4,to:1}}}),
  A('paint','Paint Shop',-38,-30,-22,-8,{tag:'siteA',deco:{floor:0xefe6ea,wall:'corrugated',accent:0x8a93a3,paint:{color:0xff6fae,frac:.6,from:0,to:1}}}),
  A('pack','Packing Room',22,-30,38,-6,{tag:'siteB',deco:{floor:0xdccaa6,wall:'cardboard'}}),
  A('dry','Drying Room',-22,-38,-8,-26,{tdm:1,deco:{floor:0xe6e0e6,wall:'corrugated',accent:0x8a93a3,paint:{color:0x62dbff,frac:.5,from:0,to:1}}}),
  A('tape','Tape Room',8,-38,22,-26,{tdm:1,deco:{floor:0xd4c4a4,wall:'cardboard'}}),
  A('service','Service Corridor',1,-34,8,-12,{deco:{floor:FAC_CONC,wall:'corrugated',accent:FAC_GREY,paint:{color:0x5d6675,frac:.3},stripes:FAC_HAZ}}),
  A('line','Robot Line',-8,-44,8,-34,{tag:'spawn1',deco:{floor:0xc9d3e0,wall:'corrugated',accent:0x2f6fb5,paint:{color:0xe8402f,frac:.25}}}),
 ],
 links:[
  L('dock','bayW','open',-12,31,-12,35),
  L('dock','bayE','open',12,31,12,35),
  L('bayW','parts','open',-26,30.5,-26,35.5),
  L('bayE','belt','open',28,30.5,28,35.5),
  L('dock','qc','open',-5.5,30,-.5,30),
  L('qc','hall','open',-5.5,4,-.5,4),
  L('parts','paint','open',-33,-8,-27,-8),
  L('parts','primer','open',-26,-7,-26,-3),
  L('primer','paint','open',-25.5,-8,-22.5,-8),
  L('primer','hall','open',-10,-7,-10,-3),
  L('belt','pack','open',31.6,-6,35.6,-6),
  L('hall','wrap','door',10,-7,10,-5),
  L('wrap','pack','door',22,-8,22,-6),
  L('wrap','catwalk','ramp',10,-12,16,-8,{label:'Loading Ramp',look:'steelramp'}),
  L('catwalk','paint','drop',-33,-12,-23,-12),
  L('catwalk','primer','drop',-20,-8,-12,-8),
  L('catwalk','hall','drop',-8,-8,-2,-8),
  L('hall','service','open',4.5,-12,7.5,-12),
  L('service','catwalk','stairs',1,-18,4,-12,{label:'Service Stairs',look:'steelstairs'}),
  L('service','line','open',3.5,-34,7.5,-34),
  L('line','dry','open',-8,-37.5,-8,-34.5),
  L('dry','paint','open',-22,-29.5,-22,-26.5),
  L('line','tape','open',8,-37.5,8,-34.5),
  L('tape','pack','open',22,-29.5,22,-26.5),
 ],
 props:[
  // Mid: the moulding press in the hall's south-east corner (its ram moves inside the box: decoration only).
  P('press',7.5,1.5,5,5,7),P('partcrate',-7.5,2.5,1.6,1.6,1.1),P('partsbin',-5,-2,.9,.9,4.5),P('partsbin',4,-3,.9,.9,4.5),
  // A: Paint Shop.
  P('paintbot',-35.5,-27.5,5,5,6.5),P('sprayarm',-31,-28.8,1.6,1.6,4.6),P('sprayarm',-36.6,-21.5,1.6,1.6,4.6),
  P('paintrack',-37.3,-16,1.2,5,3),P('paintvat',-26,-27,1.6,1.6,1.2),
  P('paintcan',-24.6,-15,1.4,1.4,1.4,{color:0xff6fae}),P('paintcan',-33.8,-14,1.4,1.4,1.2,{color:0x62dbff}),
  P('splat',-25.8,-21,3,2.2,.02,{color:0xff6fae}),P('splat',-32.5,-23.5,2,1.8,.02,{color:0x62dbff}),
  P('splat',-25.5,-11,1.6,1.2,.02,{color:0xffc61a}),P('splat',-15,-5.5,2.2,1.6,.02,{color:0xff6fae}),
  // B: Packing Room.
  P('boxwall',36.25,-18,2.9,16,5.5),P('tapegun',25.5,-28.6,3.4,1.6,2.4),P('boxstack',26.5,-9.8,1.8,1.8,1.8),P('boxstack',35.5,-28.3,2,2,2),
  P('boxstack',33.5,-24.5,1.8,1.8,1.8),P('boxstack',26.5,-25,1.6,1.6,1.2),
  P('wraptunnel',18.9,-8,5.8,6,1.2,{y:2.6,ghost:true}),
  // Lanes and back rooms.
  P('qcstamp',-4.95,17,1.1,5,3.6),P('rejectbin',-1,10,1.4,1.4,1.1),
  P('shelf',-33.05,24,1.3,6,3.2),P('shelf',-33.05,12,1.3,6,3.2),P('shelf',-33.05,0,1.3,6,3.2),
  P('paintrack',-15,-37.25,6,.9,3),P('boxstack',20.6,-36.8,1.8,1.8,1.8),
  P('truck',-8.5,38.6,3.4,1.6,1.6),P('truck',8.5,38.6,3.4,1.6,1.6),P('partcrate',-18,-2.7,1.6,1.2,1),
  // Robot Line: a rack of finished robots along the defenders' back wall.
  P('paintrack',0,-43.3,8,1.2,3,{done:true}),
 ]}

// A fold-out die-cast car town playset on the play-mat floor. A: Fire Station (engine bay under the Hose Loft, the
// ladder truck ramps up to the loft, the pole drops back down). B: Car Park (ground floor under the roof deck, a car
// lift and a straight ramp up, a drop back down). Mid is the Roundabout with the Overpass over it, from the On-Ramp to
// the fire station roof. Lanes: the Highway (toll gate), the Mountain Tunnel and Main Street.
const TOWN_ROAD=0x7d8494,TOWN_ROCK=0x9a8676
const town={name:'Playset Town',theme:'toybox',wall:3.6,
 areas:[
  A('depot','Bus Depot',-10,32,10,42,{tag:'spawn0',deco:{floor:0xd9d4c7,wall:'letters',paint:{color:0xf2b51c,frac:.3,from:0,to:1}}}),
  A('lotW','Car Lot',-30,32,-10,38,{tdm:0,deco:{floor:TOWN_ROAD}}),
  A('lotE','Petrol Station',10,32,30,38,{tdm:0,deco:{floor:0xd9d4c7,paint:{color:0x2fa860,frac:.3,from:0,to:1}}}),
  A('highway','Highway',-38,-6,-30,38,{deco:{floor:TOWN_ROAD,wall:'domino'}}),
  A('mtnRd','Mountain Road',30,20,38,38,{deco:{floor:TOWN_ROAD,paint:{color:TOWN_ROCK,frac:.45,from:0,to:1}}}),
  A('tunnel','Mountain Tunnel',30,-8,38,20,{roof:3.4,deco:{floor:TOWN_ROAD,roof:'tunnel',paint:{color:TOWN_ROCK,frac:1,from:0,to:1}}}),
  A('main','Main Street',1,4,7,32,{deco:{floor:TOWN_ROAD,wall:'wallpaper',accent:0x2f7fe0}}),
  A('round','Roundabout',-8,-14,8,4,{tag:'mid',deco:{floor:TOWN_ROAD,track:false}}),
  A('overpass','Overpass',-24,-14,8,-10,{y:UP,rail:true,deco:{floor:TOWN_ROAD,slab:'slab',accent:0x2f7fe0}}),
  A('fireLane','Fire Lane',-24,-14,-8,-6,{deco:{floor:TOWN_ROAD,wall:'brick'}}),
  A('fire','Fire Station',-38,-22,-24,-6,{tag:'siteA',deco:{floor:0xefc2b0,wall:'brick'}}),
  A('bay','Engine Bay',-38,-32,-24,-22,{deco:{floor:0xd6cfc6,wall:'brick'}}),
  A('loft','Hose Loft',-38,-32,-32,-22,{y:UP,rail:true,deco:{floor:0xb8432f,slab:'slab',accent:0xd8241c}}),
  A('dispatch','Dispatch Yard',-24,-40,-10,-28,{tdm:1,deco:{floor:0xe6d9cf,wall:'brick'}}),
  A('alley','Back Alley',-8,-36,-3,-14,{deco:{wall:'domino'}}),
  A('hall','Town Hall',-10,-46,10,-36,{tag:'spawn1',deco:{floor:0xe9e2d4}}),
  A('busStop','Bus Stop',8,-14,24,-4,{deco:{floor:TOWN_ROAD}}),
  A('garage','Repair Shop',10,-44,24,-30,{tdm:1,deco:{floor:0xc4cad4,paint:{color:0x8d96a0,frac:.35,from:0,to:1},stripes:0xffd23f}}),
  A('park','Car Park',24,-28,40,-8,{tag:'siteB',deco:{floor:0xb9c3cf,paint:{color:0x9aa3b0,frac:.4,from:0,to:1},stripes:0xffd23f}}),
  A('under','Ground Floor',24,-36,40,-28,{deco:{floor:0xa9b2bf,paint:{color:0x9aa3b0,frac:.4,from:0,to:1},stripes:0xffd23f}}),
  A('deck','Car Park Roof',24,-36,40,-28,{y:UP,rail:true,deco:{floor:0x8d96a6,slab:'slab',accent:0xffd23f}}),
 ],
 links:[
  L('depot','lotW','open',-10,32.5,-10,37.5),
  L('depot','lotE','open',10,32.5,10,37.5),
  L('depot','main','open',1.5,32,6.5,32),
  L('lotW','highway','open',-30,32.5,-30,37.5),
  L('lotE','mtnRd','open',30,32.5,30,37.5),
  L('mtnRd','tunnel','open',30.5,20,37.5,20),
  L('highway','fire','open',-37.5,-6,-30.5,-6),
  L('tunnel','park','open',30.5,-8,37.5,-8),
  L('main','round','open',1.5,4,6.5,4),
  L('busStop','overpass','ramp',8,-14,14,-10,{label:'On-Ramp'}),
  L('overpass','fire','drop',-24,-13.5,-24,-10.5),
  L('overpass','fireLane','drop',-20,-10,-12,-10),
  L('fireLane','round','open',-8,-13.5,-8,-6.5),
  L('fireLane','fire','open',-24,-9.5,-24,-6.5),
  L('fire','loft','ramp',-37.6,-22,-35.2,-15,{label:'Ladder Truck',look:'ladder'}),
  L('loft','bay','drop',-32,-27,-32,-24,{label:'Fire Pole'}),
  L('bay','fire','open',-32.6,-22,-24.5,-22),
  L('bay','dispatch','open',-24,-31.5,-24,-28.5),
  L('dispatch','hall','open',-10,-39.5,-10,-36.5),
  L('alley','hall','open',-7.5,-36,-3.5,-36),
  L('alley','round','open',-7.5,-14,-3.5,-14),
  L('round','busStop','open',8,-8.5,8,-4.5),
  L('busStop','park','open',24,-13.5,24,-9.5),
  L('hall','garage','open',10,-40.5,10,-36.5),
  L('garage','under','open',24,-35.5,24,-31.5),
  L('under','park','open',27.4,-28,32.4,-28),
  L('park','deck','ramp',24.3,-28,26.9,-21,{label:'Car Park Ramp'}),
  L('park','deck','lift',36.6,-28,39.6,-25,{label:'Car Lift'}),
  L('deck','park','drop',33,-28,36,-28),
 ],
 props:[
  // A parapet along the open side of the car-park ramp's upper half, so nobody walks off its top edge sideways.
  P('abutment',27.15,-26,.5,4,4.4,{color:0xc4cad4}),
  // Spawns and lots: a bus at the depot, cars nosed in along the lot, pumps at the petrol station.
  P('bus',8.6,39,2.2,5.6,2.4),P('bays',-27,37.3,5.2,1.2,.02,{flip:true}),P('bays',-13,37.3,5.2,1.2,.02,{flip:true}),
  P('car',-26.5,37,2.4,1.3,1,{color:0x1f8be0}),P('car',-14.2,37,2.4,1.3,1,{color:0x2fa860}),
  P('pump',26.6,33.6,1.4,1,2),P('pump',26.6,36.4,1.4,1,2,{color:0x9a52d0}),P('car',13,33.3,2.4,1.3,1,{color:0xff7d1f}),
  // Lanes: the highway's toll gate (two booths, arms up), lane lines, a mountain over the tunnel, cars on Main Street.
  P('tollbooth',-34,13,1.4,3.6,2.8,{flip:true}),P('canopy',-36.1,13,3.2,4.4,.7,{y:3.1,ghost:true}),P('canopy',-31.9,13,3.2,4.4,.7,{y:3.1,ghost:true}),P('dashes',-34,26,.25,20,.02),P('dashes',-34,0,.25,8,.02),
  P('mountain',34,6,8,28,9,{y:3.7,ghost:true}),P('dashes',34,14,.25,8,.02),P('dashes',34,-2,.25,8,.02),P('dashes',34,29,.25,16,.02),
  P('car',6.1,11,1.3,2.4,1,{color:0xe8402f}),P('car',6.1,21,1.3,2.4,1,{color:0x9a52d0}),P('dashes',4,18,.25,24,.02),
  P('trafficlight',1.6,30.8,.5,.5,4),
  // Mid: the Roundabout fountain, zebra crossings at its mouths, the overpass on a pier.
  P('island',.9,-5.5,5,5,.4),P('lamppost',.9,-5.5,.5,.5,4.2),P('zebra',4,2.9,5,1.4,.02),P('zebra',-6.6,-10,1.4,5,.02),P('zebra',6.9,-6.5,1.4,4,.02),
  P('trafficlight',-7.3,3.3,.5,.5,4),P('car',-5.5,.5,1.3,2.4,1,{color:0x2fa860}),P('car',5.6,-11.5,1.3,2.4,1,{color:0xffc61a}),
  P('busshelter',19,-4.8,3.4,1.2,2.6),P('signpost',22.8,-4.7,.5,.5,2.8,{label:'B'}),
  // A: Fire Station. The ladder truck in the engine bay under the Hose Loft (its ladder is the ramp up), the hose tower at
  // the top of the ladder, the pole down from the loft, hydrants and cones on the apron.
  P('firetruck',-30.3,-29.85,2.4,3.7,2.4),P('hosetower',-34.2,-20.85,2,1.7,8),P('firepole',-31.65,-23.6,.3,.3,5.6),
  P('hydrant',-25,-20.6,.6,.6,.9),P('hydrant',-37,-7,.6,.6,.9),P('cone',-24.9,-17.6,.6,2,.9),
  P('car',-14,-38.6,2.4,1.3,1,{color:0xd8241c}),P('hydrant',-23,-38.8,.6,.6,.9),
  // B: Car Park. Cars in bays on the court, on the ground floor and on the roof; a P sign at the tunnel mouth.
  P('bays',38.9,-17,2.2,9,.02),P('car',38.7,-19.6,2.4,1.3,1,{color:0xffc61a}),P('car',38.7,-14.4,2.4,1.3,1,{color:0x1f8be0}),
  P('bays',32,-35.2,12,1.6,.02,{flip:true}),P('car',28.5,-34.6,1.3,2.4,1,{color:0xe8402f}),P('car',34.4,-34.6,1.3,2.4,1,{color:0x2fa860}),
  P('car',30,-35.2,2.4,1.3,1,{y:UP,color:0x9a52d0}),P('car',27,-35.2,2.4,1.3,1,{y:UP,color:0xff7d1f}),
  P('signpost',38.9,-8.8,.5,.5,2.8,{label:'P'}),
  P('car',13,-42.6,2.4,1.3,1,{color:0x62dbff}),P('paintcan',22.9,-43,1.2,1.2,1.2,{color:0xe8402f}),P('cone',11,-31,.6,.6,.9),
  P('bench',0,-45.5,3.2,.5,.45),
 ]}

export const maps=[{id:'toybox',name:'Toy Box',graph:toybox},{id:'yard',name:'Backyard',graph:yard},{id:'bunk',name:'Bunk Room',graph:bunk},{id:'park',name:'Playground',graph:park},{id:'factory',name:'Toy Factory',graph:factory},{id:'town',name:'Playset Town',graph:town}]
