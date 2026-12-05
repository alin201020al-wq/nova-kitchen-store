
const products = [
 {id:1,name:"طقم أدوات طبخ سيليكون",category:"الطبخ",price:89,icon:"🥄",desc:"أدوات عملية للاستخدام اليومي."},
 {id:2,name:"طقم علب حفظ الطعام",category:"التخزين",price:119,icon:"🥫",desc:"ترتيب أفضل وحفظ أسهل للأطعمة."},
 {id:3,name:"منظم أدراج المطبخ",category:"التنظيم",price:79,icon:"▤",desc:"استغل مساحة الأدراج بذكاء."},
 {id:4,name:"قطاعة خضار متعددة",category:"التحضير",price:99,icon:"🥕",desc:"تسهّل تحضير الخضار والوجبات."},
 {id:5,name:"مطحنة بهارات",category:"الطبخ",price:69,icon:"🫙",desc:"لإضافة نكهة طازجة لوصفاتك."},
 {id:6,name:"رف تنظيم قابل للتعديل",category:"التنظيم",price:109,icon:"▥",desc:"حل عملي للخزائن وأسطح العمل."},
 {id:7,name:"عبوة زيت للرش والصب",category:"التحضير",price:49,icon:"🫒",desc:"تحكم أسهل أثناء الطهي."},
 {id:8,name:"حافظات توابل",category:"التخزين",price:89,icon:"🧂",desc:"رتّب التوابل واجعلها بمتناول اليد."}
];

let cart = [];
const $ = s => document.querySelector(s);
const money = n => `${n.toLocaleString("ar-SA")} ر.س`;

function renderProducts(category="الكل"){
 const list=category==="الكل"?products:products.filter(p=>p.category===category);
 $("#productGrid").innerHTML=list.map(p=>`<article class="product-card"><div class="product-visual"><span>${p.category}</span>${p.icon}</div><h3>${p.name}</h3><p>${p.desc}</p><div class="product-bottom"><strong class="price">${money(p.price)}</strong><button class="add-button" data-add="${p.id}">أضف للسلة +</button></div></article>`).join("");
}

function renderCart(){
 const count=cart.reduce((s,x)=>s+x.qty,0), total=cart.reduce((s,x)=>s+x.price*x.qty,0);
 $("#cartCount").textContent=count;
 $("#cartTotal").textContent=money(total);
 $("#cartItems").innerHTML=cart.length?cart.map(x=>`<div class="cart-row"><div><strong>${x.name}</strong><small>${money(x.price)} للقطعة</small></div><div class="qty"><button data-dec="${x.id}">−</button><b>${x.qty}</b><button data-inc="${x.id}">+</button></div></div>`).join(""):'<p class="empty">سلتك فارغة حالياً.</p>';
}

function toast(msg){
 const t=$("#toast");
 t.textContent=msg;
 t.classList.add("show");
 setTimeout(()=>t.classList.remove("show"),2200);
}

function showCart(){
 $("#cartDrawer").classList.add("open");
 $("#backdrop").classList.add("show");
}

function hideCart(){
 $("#cartDrawer").classList.remove("open");
 $("#backdrop").classList.remove("show");
}

$("#productGrid").addEventListener("click",e=>{
 const id=Number(e.target.dataset.add);
 if(!id)return;
 const p=products.find(x=>x.id===id), old=cart.find(x=>x.id===id);
 old?old.qty++:cart.push({...p,qty:1});
 renderCart();
 toast("تمت إضافة المنتج إلى السلة");
});

$("#filters").addEventListener("click",e=>{
 const b=e.target.closest("[data-category]");
 if(!b)return;
 document.querySelectorAll(".filter").forEach(x=>x.classList.remove("active"));
 b.classList.add("active");
 renderProducts(b.dataset.category);
});

$("#cartItems").addEventListener("click",e=>{
 const inc=e.target.dataset.inc,dec=e.target.dataset.dec;
 if(inc)cart.find(x=>x.id===Number(inc)).qty++;
 if(dec){
  const p=cart.find(x=>x.id===Number(dec));
  p.qty--;
  if(p.qty<=0)cart=cart.filter(x=>x.id!==p.id);
 }
 renderCart();
});

$("#openCart").onclick=showCart;
$("#closeCart").onclick=hideCart;
$("#backdrop").onclick=hideCart;

$("#checkoutButton").onclick=()=>{
 if(!cart.length){
  toast("أضف منتجاً إلى السلة أولاً");
  return;
 }
 hideCart();
 $("#checkoutDialog").showModal();
};

// إصلاح زر X لإغلاق نافذة إتمام الطلب
$("#checkoutDialog").addEventListener("click",e=>{
 const button=e.target.closest("button");
 if(!button)return;
 const label=(button.getAttribute("aria-label")||button.textContent).trim().toLowerCase();
 if(["x","×","✕","إغلاق","close"].includes(label)){
  $("#checkoutDialog").close();
 }
});

$("#checkoutForm").addEventListener("submit",e=>{
 e.preventDefault();
 const data=Object.fromEntries(new FormData(e.target));
 const order={
  customer:data,
  items:cart.map(({id,name,price,qty})=>({id,name,price,qty})),
  total:cart.reduce((s,x)=>s+x.price*x.qty,0),
  createdAt:new Date().toISOString()
 };
 console.log("DEMO ORDER ONLY",order);
 $("#checkoutDialog").close();
 e.target.reset();
 cart=[];
 renderCart();
 toast("تم إنشاء طلب تجريبي محلياً. لم يتم إرسال الطلب.");
});

$("#year").textContent=new Date().getFullYear();
renderProducts();
renderCart();
