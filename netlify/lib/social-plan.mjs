const plan = [
 [
  "Feed",
  "Article",
  "Community solar. Invest or subscribe?"
 ],
 [
  "Story",
  "Poll",
  "What would you like to understand better?"
 ],
 [
  "Feed",
  "Product",
  "Gridacre Index"
 ],
 [
  "Story",
  "Drone video",
  "A solar farm from above"
 ],
 [
  "Feed",
  "Carousel",
  "How do solar projects earn revenue?"
 ],
 [
  "Story",
  "Quiz",
  "What does the solar meter count?"
 ],
 [
  "Story",
  "Questions",
  "What would you ask a solar operator?"
 ],
 [
  "Feed",
  "Portfolio",
  "Community Solar in Brazil"
 ],
 [
  "Story",
  "Drone video",
  "Wind over farmland"
 ],
 [
  "Feed",
  "Product",
  "Take cash or reinvest"
 ],
 [
  "Story",
  "Poll",
  "Which dividend feature should we show next?"
 ],
 [
  "Feed",
  "Carousel",
  "What happens after electricity is sold?"
 ],
 [
  "Story",
  "Question",
  "Do all sales become dividends?"
 ],
 [
  "Story",
  "Recap",
  "Three questions to save"
 ],
 [
  "Feed",
  "Article",
  "Before you invest in solar"
 ],
 [
  "Story",
  "Link",
  "What would you own?"
 ],
 [
  "Feed",
  "Product",
  "Set up a monthly investment"
 ],
 [
  "Story",
  "Poll",
  "What would you choose first?"
 ],
 [
  "Feed",
  "Field notes",
  "Why leave space between solar panels?"
 ],
 [
  "Story",
  "Quiz",
  "Two rows, same sun, different output. Why?"
 ],
 [
  "Story",
  "Q&A",
  "Ask about solar operations"
 ],
 [
  "Feed",
  "Carousel",
  "One purchase or monthly?"
 ],
 [
  "Story",
  "Poll",
  "Which control needs a walkthrough?"
 ],
 [
  "Feed",
  "Portfolio",
  "Solarize Africa"
 ],
 [
  "Story",
  "Quiz",
  "Which number measures electricity generated?"
 ],
 [
  "Story",
  "Drone video",
  "Between the rows"
 ],
 [
  "Feed",
  "Brand",
  "Invest in solar infrastructure"
 ],
 [
  "Story",
  "Link",
  "Which guide would you save?"
 ],
 [
  "Story",
  "Poll",
  "What should we explore next?"
 ],
 [
  "Story",
  "Drone video",
  "Inside a wind farm"
 ]
];
const launch = ["You can take part in community solar in two very different ways. A subscription may reduce your electricity bill through credits. An investment gives you a financial interest in a project or portfolio under its offering terms.\n\nWhat would you pay, what could you receive, and what happens if you want to leave?\n\nRead “Community Solar Investing vs. Subscribing” at gridacre.xyz.", "How would you split an investment across four solar portfolios?\n\nIn this example, 40% goes to U.S. Energy Infrastructure, 25% to Solarize Africa, 20% to Community Solar in Brazil and 15% to LATAM Energy.\n\nIn the Gridacre Index, move a slider to adjust a portfolio’s share. Lock a percentage to keep it in place while you adjust the others.\n\nThe percentages show an example allocation. They don’t represent investment returns.", "How does electricity turn into income for a solar farm?\n\nIn one common arrangement, a buyer agrees to pay a fixed price for each kilowatt-hour the project delivers. If the meter records 100,000 kWh at $0.08 per kWh, the project earns $8,000 in electricity sales.\n\nThat $8,000 is gross revenue. Operating costs, debt payments and reserves affect how much, if anything, is available to investors.\n\nSwipe to the last slide for three questions to ask about a solar project.\n\nThis is a hypothetical example. Actual contracts, costs and distributions vary.\n\n#SolarEnergy #SolarInvesting #EnergyInfrastructure"];

const community='https://gridacre.xyz/articles/community-solar-investing-vs-subscribing/';
const guide='https://gridacre.xyz/articles/solar-investment-due-diligence/';
const photo=(img,first,accent,body='')=>({layout:'photo',img,first,accent,body});
const lesson=(first,accent,body,img,light=false)=>({layout:'lesson',first,accent,body,img,light});
const prompt=(first,accent,img)=>({layout:'prompt',first,accent,img});
const art=(name)=>({layout:'art',img:name+'.jpg'});
const article=(first,accent,body,img)=>({layout:'article',first,accent,body,img,label:'Featured article',cta:'Read the guide'});
const entries=[
 [launch[0],[{...article('Community solar','Invest or subscribe?','Compare bill credits with a financial stake in a project.','community.jpg'),original:'article.jpg'}],'Add this guide to your profile links.',[community]],
 ['A lower electricity bill or a stake in a solar project? Tell us which side of community solar you want to understand.',[
 prompt('Community solar','What interests you?','community.jpg'),
 lesson('Two ways to','take part.','A subscriber may receive bill credits. An investor holds a financial interest under the offering terms.','investment-offering-48',true)
 ],'Add a Poll with “Bill credits” and “Investing” to frame one. Add the guide link to frame two.',[community]],
 [launch[1],[art('index')]],
 ['From the air, the paths through a solar farm are easy to spot. They give maintenance crews access to the panels and the equipment that connects them.',[{...prompt('A solar farm','from above','facility.jpg'),low:true}],'Aerial footage by Jakub Zerdzicki via Pexels. Illustrative location.'],
 [launch[2],Array.from({length:6},(_,i)=>art('revenue-0'+(i+1)))],
 ['A kilowatt tells you the rate of production. A kilowatt-hour tells you how much electricity was produced over time.',[
 prompt('What does a solar','meter record?','steel.jpg'),
 lesson('Kilowatt-hours','measure energy.','At a steady 2 kW for three hours, a system generates 6 kWh.','cell.jpg',true)
 ],'Use a quiz with “kW” and “kWh delivered”. Select kWh as the answer.'],
 ['What would you ask the person who keeps a solar project running? Send us a question about the equipment or the business.',[{...prompt('Ask a solar','operator.','helmet.jpg'),x:23,low:true}],'Place a Questions sticker in the open space. Save replies for a future Q&A.'],
 ['How can someone share in solar energy when they live in an apartment? In Brazil, eligible customers can receive electricity credits from a shared installation located elsewhere.\n\nInvesting in the Community Solar in Brazil portfolio is a different arrangement. Your financial interest depends on the offering terms. Read our comparison at gridacre.xyz.',[art('brazil')],'Link the comparison in your profile.',[community]],
 ['The turbines turn above the fields while farming continues below. In many wind projects, landowners can still grow crops or graze livestock between turbines.',[prompt('Wind over','farmland','wind-fields.jpg')],'Aerial footage by Eric Balcon via Pexels. Illustrative location.'],
 ['What would you do with a paid dividend?\n\nIn Dividends, open Auto reinvest dividends. Expand your account and choose which portfolios should reinvest eligible payments. You can change each switch independently. Reinvestment stays in the same account.\n\nThe $125 shown is an example.',[art('dividends')]],
 ['Which would you like to see step by step, moving eligible earnings to your wallet or setting up automatic reinvestment?',[prompt('Your dividends.','What comes next?','investment-offering-5')],'Add a Poll with “Wallet transfers” and “Auto-reinvest”.'],
 ['A solar farm makes a sale. How much is left to pay investors?\n\nFollow the cash through an example month. The price paid for electricity is only the first part of the calculation. Save this guide for the next time you read a project report.',[
 photo('hero','After the','electricity sale'),
 lesson('The buyer pays','$8,000.','In this example the project delivers 100,000 kWh at $0.08 per kWh. That’s the month’s gross revenue.','investment-offering-48',true),
 lesson('Running the site','costs $2,000.','Maintenance, insurance and other operating costs leave $6,000 in this example.','anchor'),
 lesson('Debt and reserves','take $3,000.','The project makes a $2,000 loan payment and sets aside $1,000 for future repairs.','lulekani',true),
 lesson('What’s left?','$3,000.','The project may distribute some of this balance, depending on its agreements and other obligations. This example describes project cash flow.','impact-landscape')
 ]],
 ['If a project spends $500 replacing a damaged component, that cash can’t also go to investors. Ask how the project budgets for repairs.',[lesson('Does every sale','pay a dividend?','No. Repairs, loan payments and cash reserves can reduce the amount available to distribute.','jacket.jpg',true)],'Add the checklist link.',[guide]],
 ['When you compare two solar projects, start with the buyer, the price and the length of the agreement. Save these questions for your next read.',[{...lesson('Three questions','about solar sales','', 'farm.jpg'),layout:'questions'}],'Pair this with the day five carousel.'],
 ['Before investing in solar, find three answers in the documents. What do you own? Who buys the electricity? What happens if you need to exit early?\n\nOur due diligence checklist covers the contracts, costs and risks to look for. Read the full guide at gridacre.xyz.',[article('Before you invest','in solar','A checklist for reading a solar offering.','checklist')],'Add the checklist to your profile links.',[guide]],
 ['Look for the security type in the offering documents. Debt and equity give you different payment rights and priorities.',[lesson('What would','you own?','Debt gives you a contractual claim to repayment. Equity gives you an ownership interest in the issuing entity.','farm.jpg')],'Add the due diligence checklist link.',[guide]],
 ['Want to invest a fixed amount each month? In Auto-Invest, choose a portfolio, enter the amount and pick your first investment date. Review the details and authorize the schedule.\n\nYou can change the amount, pause or cancel under Your schedules. If the wallet balance is too low on a scheduled date, that month is skipped.\n\nThe $100 schedule shown here is an example.',[{...lesson('Set up a monthly','investment','Choose your amount and date. Adjust the schedule whenever you need to.','gridacre-mark'),layout:'schedule'}]],
 ['Would you choose the portfolio or set your budget first? Once you’ve chosen both, pick the date of your first monthly purchase.',[prompt('What would','you pick first?','land.jpg'),{...lesson('Next, choose','a date.','Your first investment date sets the day for future monthly purchases.','gridacre-mark'),layout:'date'}],'Add a Poll with “The portfolio” and “Monthly amount” to frame one.'],
 ['Why leave so much room between rows of solar panels?\n\nWhen the sun sits low in the sky, the panels cast longer shadows. Spacing the rows farther apart can keep those shadows off neighboring panels. Wider gaps also leave room for crews and equipment.\n\nDesigners weigh those benefits against how many panels will fit on the site.',[photo('gold.jpg','Why leave space','between rows?')]],
 ['A shadow from a new obstruction can change output even on a clear day. Dirt and equipment faults can also explain a difference between rows.',[prompt('Same sun.','Different output?','investment-offering-48'),lesson('Three possible','causes.','Shade, dirt on a panel or an electrical fault can each reduce output. A technician checks the readings to narrow it down.','jacket.jpg',true)],'Quiz options are “Shade”, “Dirt”, “A fault” and “All three”. The last answer is correct.'],
 ['How often should panels be cleaned? Local dust, rainfall and the value of lost generation affect the answer. What else would you like to know about solar maintenance?',[lesson('When do panels','need cleaning?','Operators compare the cost of cleaning with the value of the energy they expect to recover. Rainfall and dust matter.','steel.jpg')],'Invite follow-up questions with a Questions sticker.'],
 ['Say you want to invest $300 in a solar portfolio. You could invest the full $300 today or set up three monthly purchases of $100.\n\nThe difference is timing. With a single purchase, the full amount is invested up front. With monthly purchases, you invest at the share price on each purchase date.\n\nAuto-Invest continues until you pause or cancel it. If your budget is $300, stop the schedule after the third completed purchase. Amounts are illustrative.',[
 photo('farm.jpg','One purchase','or monthly?'),
 {...lesson('Invest $300','all at once.','You buy $300 of shares today. There’s no second payment to plan for.','cell.jpg',true),layout:'timeline',once:true},
 {...lesson('Invest $100','each month.','After three $100 purchases, you’ve invested the same $300 across three dates.','land.jpg'),layout:'timeline'},
 lesson('What changes?','The timing.','Each purchase uses that day’s share price. If $300 is your limit, pause or cancel Auto-Invest after the third purchase.','impact-landscape',true)
 ]],
 ['Moving a monthly purchase to a new date and putting the schedule on hold are two different controls. Which would you like us to demonstrate?',[prompt('Which control','should we show?','solar-horizon.jpg')],'Poll options are “Change the date” and “Pause a schedule”.'],
 ['A solar project can fit on a school roof. The Solarize Africa portfolio lists a 104 kW system at Baysville School in South Africa.\n\nThe rating describes capacity. To find out how much electricity the system actually produced, look for its metered output in kWh.\n\nExplore Solarize Africa in Open portfolios.',[photo('africa-hero','Solarize','Africa','Rooftop solar in South Africa')]],
 ['MW measures power. MWh measures energy over time. A plant delivering 1 MW for an hour supplies 1 MWh.',[prompt('Which unit tracks','energy generated?','gold.jpg'),lesson('MWh measures','energy.','At a steady 1 MW for one hour, a solar farm delivers 1 MWh of electricity.','investment-offering-5',true)],'Add a quiz with “MW” and “MWh”. Choose MWh.'],
 ['Look straight down the rows. Their spacing helps limit shade and gives technicians room to reach the equipment.',[prompt('Between','the rows','solar-rows.jpg')],'Aerial footage by Altaf Shah via Pexels. Illustrative location.'],
 ['Start with a region you’re curious about. Explore its projects, see how they sell electricity and review the costs and risks of each offering.\n\nDiscover Gridacre at gridacre.xyz.',[art('brand')]],
 ['Two guides to keep handy. Start with how community solar works, then use the investment checklist when you read an offering.',[lesson('Invest or','subscribe?','Compare a credit on your electricity bill with a financial stake in a project.','community.jpg',true),lesson('Reading a solar','offering','Review contract terms, operating costs and your options for selling.','impact-landscape')],'Add one link sticker per frame, in the order shown.',[community,guide]],
 ['Help choose our next series. Would you rather visit a solar site or take a guided tour of the investor dashboard?',[prompt('Where should','we go next?','turbines.jpg')],'Poll options are “A project visit” and “The dashboard”.'],
 ['A close look at the turning blades of a wind turbine. The blades turn a rotor that drives a generator, converting motion into electricity.',[{...prompt('Inside a','wind farm','wind-rotor.jpg'),low:true}],'Aerial footage by Matthias Groeneveld via Pexels. Illustrative location.']
];
const clips={4:'solar-horizon',9:'wind-fields',26:'solar-rows',30:'wind-rotor'};
export const month=entries.map(([caption,slides,note='',links=[]],i)=>{
 const [kind,format,title]=plan[i];
 return {id:'day-'+(i+1),day:i+1,kind,format,title,caption,slides,note,links,clip:clips[i+1]};
});

// Keep the original post IDs stable when two formats share a date.
function feed(day,title,caption,slide,note=''){
 month.push({id:'day-'+day+'-feed',day,kind:'Feed',format:slide.layout==='team'?'Spotlight':'Product',title,caption,slides:[slide],links:[],note});
}
function product(feature,first,accent,body,light=false){
 return {layout:'product',feature,first,accent,body,light,img:'gridacre-mark'};
}
const sample='AI-generated portrait and sample quote. Replace the photo, name, role and quote with approved team material before publishing.';
feed(2,'Explore open portfolios',
 'Curious about community solar in Brazil or energy infrastructure in the U.S.? Open the menu in your Gridacre dashboard and choose Open Portfolios. Pick a portfolio to see which projects it covers and how the offering works.',
 product('browse','Where would','you invest?','Explore four portfolios by region and see what each one holds.'));
feed(6,'Team spotlight · Solar engineering',
 'What can one row of panels tell you about a whole solar farm? Comparing neighboring rows can help the engineering team narrow down a change in output.\n\nWhat would you ask a solar engineer?',
 {layout:'team',label:'Team spotlight',img:'helmet.jpg',first:'Solar engineering',accent:'Field operations',body:'When one row produces less power, I look at the row beside it. Did the same cloud pass over both?'},sample);
feed(11,'Reinvest dividends by portfolio',
 'You can reinvest paid dividends in one portfolio and keep them as cash in another. Open Dividends, select Auto reinvest dividends, then expand the account you want to manage.\n\nEach switch applies to that portfolio in that account.',
 product('reinvest','Reinvest on','your terms.','Choose which portfolios reinvest paid dividends in the same account.',true));
feed(14,'Read your portfolio breakdown',
 'Shares tell you how many units you own. Market value tells you what those holdings are worth at current prices. In this example, two holdings worth $600 and $400 add up to $1,000.\n\nFind your own figures under Portfolio Performance.',
 product('breakdown','What do your','shares add up to?','See the market value of each holding and how it contributes to the total.'));
feed(18,'Plan a year of contributions',
 'Set aside $100 a month for 12 months and your contributions add up to $1,200. Try a different monthly amount in the Gridacre Returns Calculator and compare your contributions with the estimated value.\n\nThis example counts deposits only. Investment results can vary.',
 product('calculator','What could you','put aside?','Start with a monthly amount. See how much you’d contribute over a year.',true));
feed(20,'Team spotlight · Wind maintenance',
 'What does a wind technician check before climbing a tower? A change in vibration can help the crew decide what to inspect and which tools to bring.\n\nWhat else would you like to know about turbine maintenance?',
 {layout:'team',label:'Team spotlight',img:'jacket.jpg',first:'Wind maintenance',accent:'Field operations',body:'Before we climb, we check the vibration readings. A small change can tell us where to look first.'},sample);
feed(23,'Find a purchase in account activity',
 'Funding your wallet and buying shares are two separate steps. In this example, a $500 deposit appears on April 8. A $300 purchase follows the next day.\n\nOpen Account Activity to check the dates and amounts for your own transactions.',
 product('activity','From deposit','to investment.','Follow the money from your wallet to your portfolio in Account Activity.'));
feed(29,'Check the split before you invest',
 'How would a $500 investment split across two portfolios? A 60% allocation to U.S. Energy Infrastructure puts $300 there. The other 40% puts $200 into Community Solar in Brazil.\n\nCheck the amounts and funding source on Review investment before you confirm.',
 product('review','One order.','Two portfolios.','Check how a 60/40 split turns into dollar amounts before you invest.',true));
month.push({id:'day-25-ev',day:25,kind:'Story',format:'Video',title:'A row of EV chargers',
 caption:'Why build several chargers in one place? Each bay gives another driver a place to stop. The power available to each car depends on the station’s grid connection, how it shares power and what the car can accept.\n\nA Gridacre design concept.',
 slides:[{...prompt('At the charging','station','charger.jpg'),low:true}],links:[],clip:'charging',
 note:'3D visualization of a Gridacre charging station concept. Environment and surface textures from Poly Haven.'});
for(const p of month){
 if(!p.clip)continue;
 p.seconds=15;
 if(p.clip==='charging')continue;
 if(p.clip==='wind-rotor')p.note+=' The Gridacre intro dissolves into live-action turbine footage.';
 else p.note+=' The animated Gridacre intro fades into an AI-generated concept image, followed by illustrative stock footage.';
}
month.sort((a,b)=>a.day-b.day);
