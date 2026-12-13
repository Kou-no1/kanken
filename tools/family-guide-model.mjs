// 承認済みの公開情報だけを抽出する。未承認のURLや価格、内部教材を配信しない。
export function validDate(s){return typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}

export function validSha(s){return typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);}

export function evidence(s){return typeof s==="string"&&s.trim().length>=12&&s.length<=400;}

export function noteArticle(url){if(typeof url!=="string")return null;try{const u=new URL(url);if(u.protocol!=="https:"||u.hostname!=="note.com"||u.port||u.username||u.password||u.search||u.hash||u.href!==url)return null;const m=u.pathname.match(/^\/([a-zA-Z0-9_-]{1,64})\/n\/(n[0-9a-f]{8,32})$/);return m?{url,handle:m[1]}:null;}catch{return null;}}

export function validSampleUrl(url,p,g){
 if(g.kind==="note-free-section")return !!noteArticle(url);
 if(g.kind!=="official-pdf"||typeof url!=="string")return false;
 return url==="https://manabitane.jp/kanken/samples/"+p.productId+"-"+p.version+".pdf";
}

export function publishedProduct(p,g,source){
 if(!p||!g||!source||p.productId!==g.productId||p.productId!==source.productId||p.version!==g.version||p.version!==source.version||p.appId!=="kanken"||!Number.isInteger(p.grade)||p.grade<5||p.grade>10||p.schoolYear!==11-p.grade||source.grade!==p.grade||source.schoolYear!==p.schoolYear||typeof p.saleAllowed!=="boolean"||p.saleAllowed!==source.saleAllowed||!Array.isArray(p.contentIds)||!Array.isArray(p.worksheetIds)||!Array.isArray(source.days))throw Error("商品台帳の不一致");
 if(!/^[a-z0-9-]+$/.test(p.productId)||!/^(\d+\.){2}\d+(?:-draft)?$/.test(p.version))throw Error("商品ID・版不正");
 const copy=g.publicCopy,targets=new Set(source.days.flatMap(d=>d.targets)),tasks=source.days.flatMap(d=>d.tasks.map(q=>q.id)),days=source.days.length;
 if(!copy||copy.title!==source.title||!["description","feature"].every(k=>typeof copy[k]==="string"&&copy[k].trim())||copy.targets!==targets.size||!Number.isInteger(copy.fullPages)||copy.fullPages<days||!Number.isInteger(copy.samplePages)||copy.samplePages<1||copy.samplePages>copy.fullPages||p.contentIds.length!==tasks.length||p.worksheetIds.length!==days||p.contentIds.some((v,i)=>v!==tasks[i])||new Set(tasks).size!==tasks.length)throw Error("公開用説明と教材の不一致 "+p.productId);
 const sample=g.sample,sale=g.sale;if(!sample||!sale||typeof sample.approved!=="boolean"||typeof sale.approved!=="boolean")throw Error("公開ゲート不正");
 let sampleUrl=null,salesUrl=null,price=null;
 if(sample.approved){
  if(p.version.endsWith("-draft")||!validSampleUrl(p.sampleUrl,p,sample)||sample.url!==p.sampleUrl||sample.publicNoLogin!==true||!validSha(sample.sha256)||!validDate(sample.checkedOn)||![sample.reviewEvidence,sample.rightsEvidence,sample.approvalEvidence].every(evidence))throw Error("無料見本の承認情報が不足");
  sampleUrl=p.sampleUrl;
 }else if(p.sampleUrl!==null||sample.url!==null)throw Error("未承認の無料見本URL");
 if(p.saleAllowed||sale.approved){
  const note=noteArticle(p.salesUrl);
  if(p.saleAllowed!==true||sale.approved!==true||p.reviewStatus!=="human-reviewed"||p.rightsStatus!=="approved-for-sale"||source.reviewStatus!==p.reviewStatus||source.rightsStatus!==p.rightsStatus||p.version.endsWith("-draft")||!sampleUrl||!note||sale.url!==p.salesUrl||note.handle!==sale.sellerHandle||sale.productVersion!==p.version||sale.httpStatus!==200||!validDate(sale.checkedOn)||!validSha(sale.pdfSha256)||!Number.isSafeInteger(sale.confirmedPriceJPY)||sale.confirmedPriceJPY<=0||![sale.humanReviewEvidence,sale.rightsEvidence,sale.printEvidence,sale.listingEvidence,sale.sellerTermsEvidence,sale.operatorApprovalEvidence].every(evidence))throw Error("販売ゲート未通過");
  salesUrl=p.salesUrl;price=sale.confirmedPriceJPY;
 }else if(p.salesUrl!==null||sale.url!==null)throw Error("未承認の販売URL");
 return {productId:p.productId,schoolYear:p.schoolYear,title:copy.title,description:copy.description,feature:copy.feature,days,tasks:tasks.length,targets:targets.size,fullPages:copy.fullPages,samplePages:copy.samplePages,status:salesUrl?"on-sale":sampleUrl?"sample-ready":"preparing",sampleUrl,salesUrl,price};
}

export function buildPublicCatalog(catalog,gates,sources){
 if(catalog?.schemaVersion!==1||gates?.schemaVersion!==1||!Array.isArray(catalog.products)||!Array.isArray(gates.products)||!Array.isArray(sources)||!catalog.products.length||catalog.products.length!==gates.products.length||catalog.products.length!==sources.length)throw Error("台帳件数不正");
 const ids=catalog.products.map(x=>x.productId);
 if(new Set(ids).size!==ids.length||new Set(gates.products.map(x=>x.productId)).size!==ids.length||new Set(sources.map(x=>x.productId)).size!==ids.length)throw Error("商品ID重複");
 return catalog.products.map(p=>publishedProduct(p,gates.products.find(g=>g.productId===p.productId),sources.find(s=>s.productId===p.productId)));
}
