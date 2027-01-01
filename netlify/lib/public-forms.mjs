import { createHmac } from 'node:crypto';

export const formsPath = '/api/public-forms';
export const bucket = 'gridacre-proposals';
export const applicationTypes = {
  project:'Project application', contact:'Contact request', feedback:'Feedback',
  wealth:'Wealth updates', art:'Art updates', follow:'Portfolio follow', roof:'Roof enquiry'
};
const headers = {'cache-control':'no-store','x-content-type-options':'nosniff'};
const failure = (error, status=400) => Response.json({error},{status,headers});
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const emailPattern = /^[^\s@<>,;:"\\()[\]]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
function requireValue(condition) {
  if (!condition) throw new TypeError('Invalid submission');
}
function field(value, max=240, required=true) {
  requireValue(typeof value === 'string' || typeof value === 'number' || (!required && value == null));
  const text = String(value ?? '').trim();
  requireValue((!required || !!text) && text.length<=max && !text.includes('\0'));
  return text;
}

function projectDetails(input) {
  const solar = ['solar','solar_bess'].includes(input.technology);
  const battery = ['bess','solar_bess'].includes(input.technology);
  const ev = input.technology==='ev_charging';
  const operating = input.projectStatus==='operating';
  requireValue(solar || battery || ev);
  requireValue(['operating','under_construction','development'].includes(input.projectStatus));
  requireValue(['financing','sale'].includes(input.transactionType));
  requireValue(['spe','corporate','individual','other'].includes(input.ownershipStructure));
  requireValue(/^[A-Z]{3}$/.test(input.requestedAmountCurrency) && Intl.supportedValuesOf('currency').includes(input.requestedAmountCurrency));
  const date=field(input.commercialOperationDt,10);
  requireValue(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date));
  const required=['projectName','businessName','contactName','phone','companyRole','projectCountry',
    'projectState','projectCity','technology','projectStatus','commercialOperationDt','transactionType',
    'requestedAmountCurrency','ownershipStructure','currentOwner',operating?'omProvider':'epcContractor'];
  if (solar) {
    requireValue(['rooftop','ground_mounted','carport','other'].includes(input.mountingType));
    required.push('mountingType','moduleManufacturer','moduleModel','inverterManufacturer','inverterModel','rackingManufacturer','rackingModel');
  }
  if (battery) required.push('batteryManufacturer','batteryModel');
  if (ev) required.push('evChargerManufacturer','evChargerModel');
  else {
    requireValue(['community_solar','single_offtaker_ppa','asset_lease'].includes(input.revenueStructure));
    required.push('revenueStructure');
  }
  const details={};
  for (const name of required) details[name]=field(input[name]);
  for (const name of ['businessDescription','siteDescription','siteControlStatus']) details[name]=field(input[name],6000);
  for (const name of ['companyWebsite','additionalTransactionNotes','additionalNotes']) {
    if (input[name]) details[name]=field(input[name],6000);
  }
  if (details.companyWebsite) requireValue(/^https?:\/\/\S+\.\S+$/i.test(details.companyWebsite));
  const amounts=['requestedAmount'];
  if (solar) amounts.push('systemSizeDC','systemSizeAC');
  if (battery) amounts.push('bessPowerMW','bessEnergyMWh');
  if (ev) amounts.push('evChargerPowerKW','evChargerStalls');
  for (const name of amounts) {
    const value=input[name];
    requireValue(Number.isFinite(value) && value>0 && value<=Number.MAX_SAFE_INTEGER);
    if (name==='evChargerStalls') requireValue(Number.isInteger(value));
    details[name]=value;
  }
  const types=['Company / Project Deck','Seller Project Financial Model','Interconnection','Technical Documents'];
  if (!solar || input.mountingType!=='rooftop') types.push('Site Control');
  if (operating && solar) types.push('Production Reports');
  if (operating && ev) types.push('Manufacturer Payout Report');
  requireValue(Array.isArray(input.documents) && input.documents.length<=30);
  const ids=new Set();
  details.documents=input.documents.map(doc=>{
    const id=field(doc?.awsObjectKey,36);
    requireValue(uuid.test(id) && !ids.has(id) && (types.includes(doc.type) || doc.type==='Utility Bills'));
    ids.add(id);
    return {type:doc.type,id};
  });
  requireValue(types.every(type=>details.documents.some(doc=>doc.type===type)));
  return details;
}
export function validateForm(kind,input) {
  requireValue(Object.hasOwn(applicationTypes,kind) && input && typeof input==='object' && !Array.isArray(input));
  const email=field(input.email,254,kind!=='feedback').toLowerCase();
  if (email) requireValue(emailPattern.test(email) && !/[\r\n]/.test(email));
  if (kind==='project') return {email, details:projectDetails(input)};
  const details={};
  for (const key of ['firstName','lastName']) if (input[key]) details[key]=field(input[key],120);
  if (kind==='contact' || kind==='feedback') details.message=field(input.message,6000);
  if (kind==='follow') details.portfolioId=field(input.portfolioId,80);
  if (kind==='roof') {
    details.address=field(input.address,500);
    requireValue(/.+[ ,](CT|Connecticut)[ ,]+06[0-9]{3}(-[0-9]{4})?(,? (USA|US|United States))?$/i.test(details.address));
    requireValue(Number(input.roofSize)>=10000 && Number(input.roofSize)<=1e9);
    for (const key of ['roofAge','roofSize','roofType','roofPlanSelection']) details[key]=field(input[key]);
  }
  return {email:email || null,details};
}

export async function publicForm(request,client,ip,secret) {
  if (request.method!=='POST') return failure('Use the form to submit a request.',405);
  if (request.headers.get('origin')!==new URL(request.url).origin) return failure('Open the form on Gridacre.',403);
  if (request.headers.get('content-type')?.split(';')[0]!=='application/json') return failure('Invalid submission format.',415);
  const raw=await request.text();
  if (raw.length>50000) return failure('Please shorten your entries.',413);
  const hash=value=>createHmac('sha256',secret).update('public-forms:'+value).digest('hex');
  let kind, draft, values;
  try {
    const body=JSON.parse(raw);
    kind=body.kind;
    requireValue(typeof kind==='string' && uuid.test(body.draft));
    draft=hash(body.draft);
    if (kind==='upload') {
      const name=field(body.name,180);
      requireValue(!/[\/\\\x00-\x1f\x7f]/.test(name) && /\.(pdf|jpe?g|png|docx?|xlsx?|xlsm|xlsb)$/i.test(name));
      requireValue(Number.isInteger(body.size)&&body.size>0&&body.size<=10485760);
      values={p_name:name,p_size:body.size};
    } else {
      const {email,details}=validateForm(kind,body.input);
      values={p_kind:kind,p_email:email,p_details:details,p_key:hash(JSON.stringify([draft,kind,email,details]))};
    }
  } catch {
    return failure('Check your entries and required documents, then try again.');
  }
  const upload=kind==='upload';
  const {data:id,error}=await client.rpc(upload?'gridacre_reserve_proposal_file':'gridacre_submit_application',
    {...values,p_source:hash(ip||'unknown'),p_draft:draft});
  if (error?.message==='submission_limit') return failure('Too many requests. Please try again later.',429);
  if (error?.message==='invalid_documents') return failure('Check your uploaded documents and try again.',422);
  if (error||!uuid.test(id)) return failure('We could not save this request. Please try again.',503);
  if (upload) {
    const signed=await client.storage.from(bucket).createSignedUploadUrl(id,{upsert:false});
    if (signed.error||!signed.data?.signedUrl) return failure('Could not start the upload.',503);
    return Response.json({id,url:signed.data.signedUrl},{headers});
  }
  return Response.json({id},{headers,status:201});
}
