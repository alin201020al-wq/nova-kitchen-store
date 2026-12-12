const config = window.NOVA_CONFIG;

const supabaseClient = window.supabase.createClient(
  config.SUPABASE_URL,
  config.SUPABASE_PUBLISHABLE_KEY
);

const $ = selector => document.querySelector(selector);
const BUCKET = "products-images";
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const loginForm = $("#loginForm");
const loginMessage = $("#loginMessage");
const dashboard = $("#dashboard");
const adminContent = $("#adminContent");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showMessage(message, isError = true) {
  loginMessage.textContent = message;
  loginMessage.style.color = isError ? "#b42318" : "#16803c";
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date(value));
}

/* =========================
   لوحة التحكم والأقسام
========================= */

function renderDashboard() {
  adminContent.innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin:20px 0;">
      <button type="button" id="showProducts">المنتجات</button>
      <button type="button" id="showManageProducts">إدارة المنتجات</button>
      <button type="button" id="showOrders">طلبات العملاء</button>
      <button type="button" id="showReviews">تسجيلات العملاء</button>
    </div>
    <div id="sectionContent"></div>
  `;

  $("#showProducts").addEventListener("click", () => showSection("products"));
  $("#showManageProducts").addEventListener("click", () => showSection("manage"));
  $("#showOrders").addEventListener("click", () => showSection("orders"));
  $("#showReviews").addEventListener("click", () => showSection("reviews"));

  showSection("products");
}

function showSection(section) {
  const buttons = {
    products: $("#showProducts"),
    manage: $("#showManageProducts"),
    orders: $("#showOrders"),
    reviews: $("#showReviews")
  };

  Object.entries(buttons).forEach(([key, button]) => {
    button.style.background = key === section ? "#16803c" : "#777";
  });

  if (section === "products") {
    renderProductsSection();
  } else if (section === "manage") {
    renderAddProductSection();
  } else if (section === "orders") {
    renderOrdersSection();
  } else {
    renderCustomerVoiceSection();
  }
}

/* =========================
   قسم المنتجات: عرض وتعديل وحذف
========================= */

function renderProductsSection() {
  $("#sectionContent").innerHTML = `
    <section style="margin:20px 0;">
      <h2>المنتجات</h2>
      <div id="productsList">جاري تحميل المنتجات...</div>
    </section>
  `;

  loadProducts();
}

async function loadProducts() {
  const container = $("#productsList");
  if (!container) return;

  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    container.innerHTML = "<p>تعذر تحميل المنتجات.</p>";
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = "<p>لا توجد منتجات حالياً.</p>";
    return;
  }

  container.innerHTML = data.map(product => `
    <article style="border:1px solid #ddd;border-radius:12px;padding:14px;margin:12px 0;">
      ${product.image_url ? `
        <img
          src="${escapeHTML(product.image_url)}"
          alt="${escapeHTML(product.name)}"
          style="width:110px;height:110px;object-fit:cover;border-radius:10px;"
        >
      ` : ""}
      <h3>${escapeHTML(product.name)}</h3>
      <p>القسم: ${escapeHTML(product.category)}</p>
      <p>السعر: ${Number(product.price).toLocaleString("ar-SA")} ر.س</p>
      <p>الحالة: <strong>${product.is_active ? "ظاهر في المتجر" : "مخفي"}</strong></p>

      <button
        type="button"
        data-toggle-active="${escapeHTML(product.id)}"
        style="background:${product.is_active ? "#777" : "#16803c"};"
      >
        ${product.is_active ? "إخفاء المنتج" : "إظهار المنتج في المتجر"}
      </button>

      <button type="button" data-edit-product="${escapeHTML(product.id)}">
        تعديل
      </button>

      <button
        type="button"
        data-delete-product="${escapeHTML(product.id)}"
        style="background:#b42318;"
      >
        حذف
      </button>
    </article>
  `).join("");

  container.dataset.products = JSON.stringify(data);
}

/* =========================
   قسم إدارة المنتجات: إضافة فقط
========================= */

function renderAddProductSection() {
  $("#sectionContent").innerHTML = `
    <section style="margin:20px 0;padding:18px;border:1px solid #ddd;border-radius:14px;">
      <h2>إضافة منتج جديد</h2>

      <form id="productForm">
        <label>اسم المنتج</label>
        <input id="productName" required placeholder="اسم المنتج">

        <label>القسم</label>
        <input id="productCategory" required placeholder="مثال: الطبخ">

        <label>السعر بالريال</label>
        <input id="productPrice" type="number" min="0" step="0.01" required>

        <label>صورة المنتج</label>
        <input
          id="productFile"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style="display:block;width:100%;margin:10px 0;"
        >

        <p id="imageMessage" style="color:#666;">
          اختر صورة بحجم لا يتجاوز 20 ميجابايت.
        </p>

        <img
          id="imagePreview"
          alt="معاينة صورة المنتج"
          style="display:none;width:150px;height:150px;object-fit:cover;border-radius:12px;margin:10px 0;"
        >

        <label>رابط صورة بديل (اختياري)</label>
        <input id="productImage" type="url" placeholder="https://...">

        <label>وصف المنتج</label>
        <input id="productDescription" placeholder="وصف مختصر">

        <label style="display:flex;gap:8px;align-items:center;margin:10px 0;">
          <input id="productActive" type="checkbox" checked style="width:auto;margin:0;">
          عرض المنتج في المتجر
        </label>

        <button type="submit" id="productSubmit">إضافة المنتج</button>

        <p id="productMessage"></p>
      </form>
    </section>
  `;
}

/* =========================
   قسم طلبات العملاء
========================= */

function renderOrdersSection() {
  $("#sectionContent").innerHTML = `
    <section style="margin:20px 0;">
      <h2>طلبات العملاء</h2>
      <div id="ordersList">جاري تحميل الطلبات...</div>
    </section>
  `;

  loadOrders();
}


/* =========================
   مراجعة التسجيلات الصوتية
========================= */
function renderCustomerVoiceSection() {
  $("#sectionContent").innerHTML = `<section style="margin:20px 0;"><h2>جميع آراء وتسجيلات العملاء</h2>
  <form id="adminReviewForm" style="border:1px solid #ddd;border-radius:12px;padding:16px;margin:15px 0;">
  <h3>إضافة تقييم جديد</h3><label>اسم العميل<input id="adminReviewName" required minlength="2" maxlength="80" style="display:block;width:100%;padding:10px;margin:7px 0;"></label>
  <label>التقييم<select id="adminReviewRating" style="display:block;padding:10px;margin:7px 0;"><option value="5">5 نجوم</option><option value="4">4 نجوم</option><option value="3">3 نجوم</option><option value="2">نجمتان</option><option value="1">نجمة</option></select></label>
  <label>نص التقييم<textarea id="adminReviewText" maxlength="1200" rows="3" style="display:block;width:100%;padding:10px;margin:7px 0;"></textarea></label>
  <label>تسجيل صوتي اختياري<input id="adminReviewAudio" type="file" accept="audio/*" style="display:block;margin:7px 0;"></label>
  <label><input id="adminReviewApproved" type="checkbox" checked> إظهار التقييم للعملاء مباشرة</label><button type="submit" id="adminReviewSubmit" style="display:block;margin-top:14px;background:#16803c;">إضافة التقييم</button></form>
  <div id="voiceReviewsList">جاري تحميل جميع التقييمات...</div></section>`;
  $("#adminReviewForm").addEventListener("submit", addAdminReview); loadCustomerVoiceReviews();
}
async function addAdminReview(e){e.preventDefault();const b=$("#adminReviewSubmit");b.disabled=true;try{const f=$("#adminReviewAudio").files[0];let path=null;if(f){const ext=(f.name.split(".").pop()||"webm").toLowerCase();if(!["webm","ogg","mp4","m4a","mp3","wav"].includes(ext)||f.size>15*1024*1024)throw new Error("صيغة أو حجم التسجيل غير مدعوم.");path="reviews/"+crypto.randomUUID()+"."+ext;const up=await supabaseClient.storage.from("customer-voice-reviews").upload(path,f,{contentType:f.type||"audio/"+ext});if(up.error)throw up.error;}const ins=await supabaseClient.from("customer_reviews").insert({customer_name:$("#adminReviewName").value.trim(),rating:Number($("#adminReviewRating").value),review_text:$("#adminReviewText").value.trim()||null,audio_path:path,is_approved:$("#adminReviewApproved").checked});if(ins.error){if(path)await supabaseClient.storage.from("customer-voice-reviews").remove([path]);throw ins.error;}$("#adminReviewForm").reset();$("#adminReviewApproved").checked=true;alert("تمت إضافة التقييم.");await loadCustomerVoiceReviews();}catch(err){console.error(err);alert(err.message||"تعذرت الإضافة.");}finally{b.disabled=false;}}
async function loadCustomerVoiceReviews(){const box=$("#voiceReviewsList");if(!box)return;const {data,error}=await supabaseClient.from("customer_reviews").select("id,customer_name,rating,review_text,audio_path,is_approved,created_at").order("created_at",{ascending:false});if(error){box.textContent="تعذر تحميل التقييمات.";return;}if(!data?.length){box.innerHTML="<p>لا توجد تقييمات حالياً.</p>";return;}const cards=await Promise.all(data.map(async r=>{let audio="";if(r.audio_path){const {data:s}=await supabaseClient.storage.from("customer-voice-reviews").createSignedUrl(r.audio_path,3600);audio=s?.signedUrl?`<audio controls preload="none" src="${escapeHTML(s.signedUrl)}" style="width:100%;margin:12px 0;"></audio>`:"<p>تعذر تشغيل التسجيل.</p>";}return `<article style="border:1px solid #ddd;border-radius:12px;padding:16px;margin:12px 0;"><strong>${escapeHTML(r.customer_name)}</strong> <span>${r.is_approved?"ظاهر للعملاء":"مخفي"}</span><small style="display:block;color:#777;">${formatDate(r.created_at)} · ${Number(r.rating)}/5 نجوم</small>${r.review_text?`<p>${escapeHTML(r.review_text)}</p>`:""}${audio}<button type="button" data-toggle-review="${escapeHTML(r.id)}" data-approved="${r.is_approved}" style="background:#16803c;">${r.is_approved?"إخفاء من المتجر":"اعتماد وإظهار للعملاء"}</button> <button type="button" data-delete-review="${escapeHTML(r.id)}" style="background:#b42318;">حذف التقييم والتسجيل</button></article>`;}));box.innerHTML=cards.join("");}
/* =========================
   تحميل طلبات العملاء
========================= */

async function loadOrders() {
  const container = $("#ordersList");
  if (!container) return;

  const { data, error } = await supabaseClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    container.innerHTML = "<p>تعذر تحميل الطلبات.</p>";
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = "<p>لا توجد طلبات حالياً.</p>";
    return;
  }

  container.innerHTML = data.map(order => `
    <article style="border:1px solid #ddd;border-radius:12px;padding:16px;margin:14px 0;">
      <h3>طلب رقم #${escapeHTML(order.order_number)}</h3>
      <p><strong>العميل:</strong> ${escapeHTML(order.customer_name)}</p>
      <p><strong>الجوال:</strong> ${escapeHTML(order.customer_phone)}</p>
      <p><strong>المدينة:</strong> ${escapeHTML(order.city)}</p>
      <p><strong>العنوان:</strong> ${escapeHTML(order.address)}</p>
      <p><strong>الملاحظات:</strong> ${escapeHTML(order.notes || "لا توجد")}</p>
      <p><strong>الإجمالي:</strong> ${Number(order.total_amount || 0).toLocaleString("ar-SA")} ر.س</p>
      <p><strong>التاريخ:</strong> ${formatDate(order.created_at)}</p>

      <h4>المنتجات</h4>

      ${(Array.isArray(order.items) ? order.items : []).map(item => `
        <p>${escapeHTML(item.name || "منتج")} × ${escapeHTML(item.quantity)}${Number.isFinite(Number(item.price)) ? " | " + Number(item.price).toLocaleString("ar-SA") + " ر.س للقطعة | الإجمالي: " + (Number(item.price) * Number(item.quantity)).toLocaleString("ar-SA") + " ر.س" : ""}</p>
      `).join("")}

      <label>حالة الطلب</label>

      <select
        data-status="${escapeHTML(order.id)}"
        style="display:block;width:100%;padding:12px;margin:8px 0;"
      >
        ${["new", "processing", "shipped", "completed", "cancelled"].map(status => `
          <option value="${status}" ${order.status === status ? "selected" : ""}>
            ${({
              new: "جديد",
              processing: "قيد التجهيز",
              shipped: "تم الشحن",
              completed: "مكتمل",
              cancelled: "ملغي"
            })[status]}
          </option>
        `).join("")}
      </select>

      <button type="button" data-save-status="${escapeHTML(order.id)}">
        حفظ الحالة
      </button>

      <button
        type="button"
        data-delete-order="${escapeHTML(order.id)}"
        style="background:#b42318;margin-top:10px;"
      >
        حذف الطلب
      </button>
    </article>
  `).join("");
}

/* =========================
   معاينة صورة المنتج
========================= */

adminContent.addEventListener("change", event => {
  if (event.target.id !== "productFile") return;

  const file = event.target.files[0];
  if (!file) return;

  const message = $("#imageMessage");
  const preview = $("#imagePreview");

  if (!ALLOWED_TYPES.includes(file.type)) {
    message.textContent = "اختر صورة JPG أو PNG أو WEBP.";
    event.target.value = "";
    preview.style.display = "none";
    return;
  }

  if (file.size > MAX_IMAGE_SIZE) {
    message.textContent = "حجم الصورة أكبر من 20 ميجابايت.";
    event.target.value = "";
    preview.style.display = "none";
    return;
  }

  preview.src = URL.createObjectURL(file);
  preview.style.display = "block";
  message.textContent = "تم اختيار الصورة، وستُرفع عند حفظ المنتج.";
});

/* =========================
   إضافة منتج جديد
========================= */

adminContent.addEventListener("submit", async event => {
  if (event.target.id !== "productForm") return;

  event.preventDefault();

  const button = $("#productSubmit");
  const selectedFile = $("#productFile").files[0];

  const product = {
    name: $("#productName").value.trim(),
    category: $("#productCategory").value.trim(),
    price: Number($("#productPrice").value),
    image_url: $("#productImage").value.trim() || null,
    description: $("#productDescription").value.trim() || null,
    is_active: $("#productActive").checked
  };

  if (
    !product.name ||
    !product.category ||
    !Number.isFinite(product.price) ||
    product.price < 0
  ) {
    $("#productMessage").textContent = "تحقق من اسم المنتج والقسم والسعر.";
    return;
  }

  button.disabled = true;

  try {
    if (selectedFile) {
      button.textContent = "جاري رفع الصورة...";
      product.image_url = await uploadProductImage(selectedFile);
    }

    button.textContent = "جاري حفظ المنتج...";

    const { error } = await supabaseClient
      .from("products")
      .insert(product);

    if (error) {
      console.error(error);
      throw new Error("تعذر حفظ المنتج: " + error.message);
    }

    $("#productMessage").textContent = "تمت إضافة المنتج بنجاح.";
    event.target.reset();
    $("#productActive").checked = true;
    $("#imagePreview").style.display = "none";
    $("#imagePreview").removeAttribute("src");
    $("#imageMessage").textContent = "اختر صورة بحجم لا يتجاوز 20 ميجابايت.";

  } catch (error) {
    console.error(error);
    $("#productMessage").textContent = error.message || "حدث خطأ أثناء الإضافة.";

  } finally {
    button.disabled = false;
    button.textContent = "إضافة المنتج";
  }
});

/* =========================
   تعديل وحذف المنتجات والطلبات
========================= */

adminContent.addEventListener("click", async event => {
  const toggleActiveButton = event.target.closest("[data-toggle-active]");
  const editButton = event.target.closest("[data-edit-product]");
  const deleteButton = event.target.closest("[data-delete-product]");

  if (toggleActiveButton) {
    const productId = toggleActiveButton.dataset.toggleActive;
    const products = JSON.parse($("#productsList").dataset.products || "[]");
    const product = products.find(item => String(item.id) === String(productId));

    if (!product) return;

    toggleActiveButton.disabled = true;
    toggleActiveButton.textContent = "جاري تحديث الحالة...";

    const { error } = await supabaseClient
      .from("products")
      .update({
        is_active: !product.is_active,
        updated_at: new Date().toISOString()
      })
      .eq("id", product.id);

    if (error) {
      console.error(error);
      alert("تعذر تحديث حالة المنتج.");
      toggleActiveButton.disabled = false;
      toggleActiveButton.textContent = product.is_active
        ? "إخفاء المنتج"
        : "إظهار المنتج في المتجر";
      return;
    }

    alert(product.is_active ? "تم إخفاء المنتج من المتجر." : "تم إظهار المنتج في المتجر.");
    await loadProducts();
    return;
  }
  const deleteOrderButton = event.target.closest("[data-delete-order]");
  const statusButton = event.target.closest("[data-save-status]");
  const toggleReview = event.target.closest("[data-toggle-review]");
  const deleteReview = event.target.closest("[data-delete-review]");
  if (toggleReview) {
    const reviewId = toggleReview.dataset.toggleReview;
    const nextApproved = toggleReview.dataset.approved !== "true";
    toggleReview.disabled = true;
    const originalText = toggleReview.textContent;
    toggleReview.textContent = "جاري تحديث الحالة...";

    try {
      // Refresh the JWT so the latest admin app_metadata role is used by RLS.
      const { data: refreshed, error: refreshError } = await supabaseClient.auth.refreshSession();
      if (refreshError) throw refreshError;
      if (!refreshed.session || refreshed.session.user?.app_metadata?.role !== "admin") {
        throw new Error("صلاحية المشرف غير محدثة. سجّل الخروج ثم ادخل مرة أخرى.");
      }

      const { data: updated, error } = await supabaseClient
        .from("customer_reviews")
        .update({ is_approved: nextApproved })
        .eq("id", reviewId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!updated) {
        throw new Error("لم يتم تعديل أي سجل. تحقق من صلاحيات المشرف أو حدّث تسجيل الدخول.");
      }

      await loadCustomerVoiceReviews();
    } catch (err) {
      console.error("Review status update failed:", err);
      alert("تعذر تحديث الحالة: " + (err.message || "خطأ غير معروف"));
      toggleReview.disabled = false;
      toggleReview.textContent = originalText;
    }
    return;
  }
  if (deleteReview) {
    if (!confirm("حذف التقييم والتسجيل الصوتي نهائياً؟")) return;
    deleteReview.disabled = true;
    const { data: review, error: readError } = await supabaseClient.from("customer_reviews").select("audio_path").eq("id", deleteReview.dataset.deleteReview).single();
    if (readError) { alert("تعذر قراءة بيانات التسجيل: " + readError.message); deleteReview.disabled = false; return; }
    if (review.audio_path) {
      const { error: storageError } = await supabaseClient.storage.from("customer-voice-reviews").remove([review.audio_path]);
      if (storageError) { alert("تعذر حذف الملف الصوتي: " + storageError.message); deleteReview.disabled = false; return; }
    }
    const { error } = await supabaseClient.from("customer_reviews").delete().eq("id", deleteReview.dataset.deleteReview);
    if (error) { alert("تعذر حذف سجل التقييم: " + error.message); deleteReview.disabled = false; return; }
    alert("تم الحذف."); await loadCustomerVoiceReviews(); return;
  }

  if (editButton) {
    const products = JSON.parse($("#productsList").dataset.products || "[]");
    const product = products.find(item => item.id === editButton.dataset.editProduct);

    if (!product) return;

    const newName = prompt("اسم المنتج:", product.name);
    if (newName === null) return;

    const newCategory = prompt("القسم:", product.category);
    if (newCategory === null) return;

    const newPrice = prompt("السعر:", product.price);
    if (newPrice === null) return;

    if (!newName.trim() || !newCategory.trim() || !Number.isFinite(Number(newPrice)) || Number(newPrice) < 0) {
      alert("تحقق من البيانات المدخلة.");
      return;
    }

    const { error } = await supabaseClient
      .from("products")
      .update({
        name: newName.trim(),
        category: newCategory.trim(),
        price: Number(newPrice),
        updated_at: new Date().toISOString()
      })
      .eq("id", product.id);

    if (error) {
      console.error(error);
      alert("تعذر تعديل المنتج.");
      return;
    }

    alert("تم تعديل المنتج بنجاح.");
    await loadProducts();
    return;
  }

  if (deleteButton) {
    if (!confirm("هل أنت متأكد من حذف هذا المنتج؟")) return;

    const { error } = await supabaseClient
      .from("products")
      .delete()
      .eq("id", deleteButton.dataset.deleteProduct);

    if (error) {
      console.error(error);
      alert("تعذر حذف المنتج: " + error.message);
      return;
    }

    alert("تم حذف المنتج.");
    await loadProducts();
    return;
  }

  if (deleteOrderButton) {
    if (!confirm("هل أنت متأكد من حذف هذا الطلب نهائياً؟")) return;

    deleteOrderButton.disabled = true;
    deleteOrderButton.textContent = "جاري الحذف...";

    const { error } = await supabaseClient
      .from("orders")
      .delete()
      .eq("id", deleteOrderButton.dataset.deleteOrder);

    if (error) {
      console.error(error);
      alert("تعذر حذف الطلب. تحقق من الصلاحيات.");
      deleteOrderButton.disabled = false;
      deleteOrderButton.textContent = "حذف الطلب";
      return;
    }

    alert("تم حذف الطلب بنجاح.");
    await loadOrders();
    return;
  }

  if (statusButton) {
    const orderId = statusButton.dataset.saveStatus;
    const select = adminContent.querySelector(`[data-status="${orderId}"]`);

    statusButton.disabled = true;

    const { error } = await supabaseClient
      .from("orders")
      .update({ status: select.value })
      .eq("id", orderId);

    statusButton.disabled = false;

    if (error) {
      console.error(error);
      alert("تعذر تحديث حالة الطلب.");
    } else {
      alert("تم تحديث حالة الطلب بنجاح.");
    }
  }
});

/* =========================
   تسجيل الخروج
========================= */

$("#logoutButton").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();

  dashboard.classList.add("hidden");
  loginForm.classList.remove("hidden");
  loginForm.reset();
  adminContent.innerHTML = "";

  showMessage("تم تسجيل الخروج.", false);
});

/* =========================
   التحقق من المدير واستعادة الجلسة
========================= */

async function checkAdmin(user) {
  const { data, error } = await supabaseClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) {
    await supabaseClient.auth.signOut();
    showMessage("هذا الحساب غير مصرح له بدخول لوحة التحكم.");
    return false;
  }

  loginForm.classList.add("hidden");
  dashboard.classList.remove("hidden");
  renderDashboard();

  return true;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const button = loginForm.querySelector('[type="submit"]');
  button.disabled = true;
  button.textContent = "جاري تسجيل الدخول...";

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: $("#email").value.trim(),
    password: $("#password").value
  });

  button.disabled = false;
  button.textContent = "تسجيل الدخول";

  if (error) {
    showMessage("تعذر تسجيل الدخول. تحقق من بيانات الدخول.");
    return;
  }

  await checkAdmin(data.user);
});

async function restoreSession() {
  const { data } = await supabaseClient.auth.getSession();

  if (data.session?.user) {
    await checkAdmin(data.session.user);
  }
}

restoreSession();
