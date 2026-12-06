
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

async function loadOrders() {
  adminContent.innerHTML = "<p>جاري تحميل الطلبات...</p>";

  const { data, error } = await supabaseClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    adminContent.innerHTML =
      "<p>تعذر تحميل الطلبات. تحقق من صلاحيات المدير.</p>";
    return;
  }

  if (!data || data.length === 0) {
    adminContent.innerHTML = "<p>لا توجد طلبات حالياً.</p>";
    return;
  }

  adminContent.innerHTML = `
    <h3>الطلبات (${data.length})</h3>
    ${data.map(order => `
      <article style="border:1px solid #ddd;border-radius:12px;padding:16px;margin:14px 0;">
        <h3>طلب رقم #${escapeHTML(order.order_number)}</h3>
        <p><strong>العميل:</strong> ${escapeHTML(order.customer_name)}</p>
        <p><strong>الجوال:</strong> ${escapeHTML(order.customer_phone)}</p>
        <p><strong>المدينة:</strong> ${escapeHTML(order.city)}</p>
        <p><strong>العنوان:</strong> ${escapeHTML(order.address)}</p>
        <p><strong>الملاحظات:</strong> ${escapeHTML(order.notes || "لا توجد")}</p>
        <p><strong>الإجمالي:</strong> ${Number(order.total_amount).toLocaleString("ar-SA")} ر.س</p>
        <p><strong>تاريخ الطلب:</strong> ${formatDate(order.created_at)}</p>

        <h4>المنتجات</h4>
        ${(Array.isArray(order.items) ? order.items : []).map(item => `
          <p>${escapeHTML(item.name)} × ${escapeHTML(item.quantity)}
          | ${Number(item.line_total || 0).toLocaleString("ar-SA")} ر.س</p>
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
        <button data-save-status="${escapeHTML(order.id)}">حفظ الحالة</button>
      </article>
    `).join("")}
  `;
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
  await loadOrders();
  return true;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const button = loginForm.querySelector('[type="submit"]');
  button.disabled = true;
  button.textContent = "جاري تسجيل الدخول...";

  const email = $("#email").value.trim();
  const password = $("#password").value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  button.disabled = false;
  button.textContent = "تسجيل الدخول";

  if (error) {
    showMessage("تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.");
    return;
  }

  await checkAdmin(data.user);
});

adminContent.addEventListener("click", async event => {
  const button = event.target.closest("[data-save-status]");
  if (!button) return;

  const orderId = button.dataset.saveStatus;
  const select = adminContent.querySelector(`[data-status="${orderId}"]`);

  if (!select) return;

  button.disabled = true;
  button.textContent = "جاري الحفظ...";

  const { error } = await supabaseClient
    .from("orders")
    .update({ status: select.value })
    .eq("id", orderId);

  if (error) {
    console.error(error);
    alert("تعذر تحديث حالة الطلب. تحقق من صلاحيات التعديل.");
  } else {
    alert("تم تحديث حالة الطلب بنجاح.");
  }

  button.disabled = false;
  button.textContent = "حفظ الحالة";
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
