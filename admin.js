
const config = window.NOVA_CONFIG;

const supabaseClient = window.supabase.createClient(
  config.SUPABASE_URL,
  config.SUPABASE_PUBLISHABLE_KEY
);

const $ = selector => document.querySelector(selector);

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
  return new Date(value).toLocaleString("ar-SA");
}

function renderDashboard() {
  adminContent.innerHTML = `
    <section style="margin:25px 0;padding:18px;border:1px solid #ddd;border-radius:14px;">
      <h2>إدارة المنتجات</h2>
      <form id="productForm">
        <input type="hidden" id="productId">

        <label>اسم المنتج</label>
        <input id="productName" required placeholder="مثال: طقم أدوات طبخ">

        <label>القسم</label>
        <input id="productCategory" required placeholder="مثال: الطبخ">

        <label>السعر بالريال</label>
        <input id="productPrice" type="number" min="0" step="0.01" required>

        <label>رابط صورة المنتج (اختياري)</label>
        <input id="productImage" type="url" placeholder="https://...">

        <label>وصف المنتج</label>
        <input id="productDescription" placeholder="وصف مختصر">

        <label style="display:flex;gap:8px;align-items:center;margin:10px 0;">
          <input id="productActive" type="checkbox" checked style="width:auto;margin:0;">
          عرض المنتج في المتجر
        </label>

        <button type="submit" id="productSubmit">إضافة المنتج</button>
        <button type="button" id="cancelEdit" style="display:none;background:#777;">إلغاء التعديل</button>
        <p id="productMessage"></p>
      </form>

      <div id="productsList">جاري تحميل المنتجات...</div>
    </section>

    <section style="margin:25px 0;">
      <h2>طلبات العملاء</h2>
      <div id="ordersList">جاري تحميل الطلبات...</div>
    </section>
  `;

  loadProducts();
  loadOrders();
}

async function loadProducts() {
  const container = $("#productsList");

  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    container.innerHTML = "<p>تعذر تحميل المنتجات. تحقق من الصلاحيات.</p>";
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = "<p>لا توجد منتجات.</p>";
    return;
  }

  container.innerHTML = data.map(product => `
    <article style="border:1px solid #ddd;border-radius:12px;padding:14px;margin:12px 0;">
      <h3>${escapeHTML(product.name)}</h3>
      <p>القسم: ${escapeHTML(product.category)}</p>
      <p>السعر: ${Number(product.price).toLocaleString("ar-SA")} ر.س</p>
      <p>الحالة: ${product.is_active ? "ظاهر في المتجر" : "مخفي"}</p>
      <button type="button" data-edit-product="${escapeHTML(product.id)}">تعديل</button>
      <button type="button" data-delete-product="${escapeHTML(product.id)}" style="background:#b42318;">حذف</button>
    </article>
  `).join("");

  container.dataset.products = JSON.stringify(data);
}

async function loadOrders() {
  const container = $("#ordersList");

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
      <p><strong>الإجمالي:</strong> ${Number(order.total_amount).toLocaleString("ar-SA")} ر.س</p>
      <p><strong>التاريخ:</strong> ${formatDate(order.created_at)}</p>

      <h4>المنتجات</h4>
      ${(Array.isArray(order.items) ? order.items : []).map(item => `
        <p>${escapeHTML(item.name)} × ${escapeHTML(item.quantity)}</p>
      `).join("")}

      <label>حالة الطلب</label>
      <select data-status="${escapeHTML(order.id)}"
        style="display:block;width:100%;padding:12px;margin:8px 0;">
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

      <button type="button" data-save-status="${escapeHTML(order.id)}">حفظ الحالة</button>
    </article>
  `).join("");
}

function resetProductForm() {
  $("#productForm").reset();
  $("#productId").value = "";
  $("#productActive").checked = true;
  $("#productSubmit").textContent = "إضافة المنتج";
  $("#cancelEdit").style.display = "none";
  $("#productMessage").textContent = "";
}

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

adminContent.addEventListener("submit", async event => {
  if (event.target.id !== "productForm") return;

  event.preventDefault();

  const button = $("#productSubmit");
  const productId = $("#productId").value;

  const product = {
    name: $("#productName").value.trim(),
    category: $("#productCategory").value.trim(),
    price: Number($("#productPrice").value),
    image_url: $("#productImage").value.trim() || null,
    description: $("#productDescription").value.trim() || null,
    is_active: $("#productActive").checked,
    updated_at: new Date().toISOString()
  };

  if (!product.name || !product.category || !Number.isFinite(product.price) || product.price < 0) {
    $("#productMessage").textContent = "تحقق من اسم المنتج والقسم والسعر.";
    return;
  }

  button.disabled = true;
  button.textContent = "جاري الحفظ...";

  const result = productId
    ? await supabaseClient.from("products").update(product).eq("id", productId)
    : await supabaseClient.from("products").insert(product);

  button.disabled = false;
  button.textContent = productId ? "حفظ التعديل" : "إضافة المنتج";

  if (result.error) {
    console.error(result.error);
    $("#productMessage").textContent = "تعذر الحفظ. تحقق من صلاحيات المنتجات.";
    return;
  }

  $("#productMessage").textContent = "تم حفظ المنتج بنجاح.";
  resetProductForm();
  await loadProducts();
});

adminContent.addEventListener("click", async event => {
  const editButton = event.target.closest("[data-edit-product]");
  const deleteButton = event.target.closest("[data-delete-product]");
  const statusButton = event.target.closest("[data-save-status]");

  if (editButton) {
    const products = JSON.parse($("#productsList").dataset.products || "[]");
    const product = products.find(item => item.id === editButton.dataset.editProduct);
    if (!product) return;

    $("#productId").value = product.id;
    $("#productName").value = product.name || "";
    $("#productCategory").value = product.category || "";
    $("#productPrice").value = product.price ?? "";
    $("#productImage").value = product.image_url || "";
    $("#productDescription").value = product.description || "";
    $("#productActive").checked = product.is_active;
    $("#productSubmit").textContent = "حفظ التعديل";
    $("#cancelEdit").style.display = "inline-block";
    $("#productForm").scrollIntoView({ behavior: "smooth" });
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
      alert("تعذر حذف المنتج. تحقق من الصلاحيات.");
      return;
    }

    alert("تم حذف المنتج.");
    await loadProducts();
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

  if (event.target.id === "cancelEdit") {
    resetProductForm();
  }
});

$("#logoutButton").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  dashboard.classList.add("hidden");
  loginForm.classList.remove("hidden");
  loginForm.reset();
  adminContent.innerHTML = "";
  showMessage("تم تسجيل الخروج.", false);
});

async function restoreSession() {
  const { data } = await supabaseClient.auth.getSession();

  if (data.session?.user) {
    await checkAdmin(data.session.user);
  }
}

restoreSession();
