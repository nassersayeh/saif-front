export async function api(path: string, body?: any, key?: string) {
	const res = await fetch(`/api/${path}`, {
		method: body ? "POST" : "GET",
		headers: {
			"Content-Type": "application/json",
			"Idempotency-Key": key || "",
		},
		body: JSON.stringify(body),
	});
	if (res.status === 401 && (path.startsWith("records") || path === "password"))
		location.replace("/");
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw Error(data.error || "تعذر الاتصال");
	return data;
}
export async function load() {
	const data = await api("records");
	let page = data.rows;
	while (page.length === 200) {
		page = (await api(`records?after=${page.at(-1)._id}`)).rows;
		data.rows.push(...page);
	}
	return {
		...data,
		rows: data.rows.map((r: any) => ({
			...r.data,
			k: r.kind,
			id: r.key,
			date: r.date,
			ref: r.ref,
			time: r.createdAt,
		})),
	};
}
export type Row = Record<string, any>;
export const names: Record<string, string> = {
	home: "لوحة التحكم",
	product: "الأصناف",
	stock: "المخزون",
	new: "إنشاء فاتورة مبيعات",
	sale: "فواتير المبيعات",
	purchase: "فواتير المشتريات",
	customer: "الزبائن",
	supplier: "الموردون",
	receipt: "سندات القبض",
	voucher: "سندات الصرف",
	installment: "الأقساط",
	cheque: "الشيكات",
	return: "المرتجعات",
	expense: "المصاريف",
	account: "الصندوق والحسابات",
	report: "التقارير",
	audit: "سجل العمليات",
	settings: "الإعدادات",
};
export const actions: Record<string, string> = {
	...names,
	capital: "رأس المال النقدي الافتتاحي",
	cancelReceipt: "إلغاء سند قبض",
	cancelVoucher: "إلغاء سند صرف",
	deleteProduct: "حذف الصنف وشطب الكمية",
	archive: "أرشفة",
	restore: "استعادة",
	openingCorrection: "تصحيح الرصيد الافتتاحي",
	adjust: "تسوية المخزون",
	transfer: "تحويل",
	reconcile: "جرد النقد",
	close: "إقفال الفترة",
	cancel: "إلغاء الفاتورة",
	check: "تحديث الشيك",
	reschedule: "إعادة الجدولة",
	movement: "حركة مخزون",
	journal: "قيد",
	login: "دخول",
	logout: "خروج",
	password: "تغيير كلمة المرور",
	failed: "دخول مرفوض",
};
export const amount = (n = 0) =>
	new Intl.NumberFormat("en", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format((Object.is(n, -0) ? 0 : n) / 100);
export function cents(v: any) {
	const s = String(v || 0);
	if (!/^\d+(\.\d{0,2})?$/.test(s))
		throw Error("استخدم رقمًا موجبًا ومنزلتين عشريتين كحد أقصى");
	const [a, b = ""] = s.split(".");
	return Number(a + b.padEnd(2, "0"));
}
export const mul = (a: number, b: number, d: number) =>
	Number((BigInt(a) * BigInt(b) * 2n + BigInt(d)) / (2n * BigInt(d)));
export const roundQty = (q: number) => Math.round(q * 1000) / 1000;
export const lineValue = (price: number, q: number) =>
	Number.isSafeInteger(Math.round(q * 1000)) ? mul(price, Math.round(q * 1000), 1000) : 0;
export const sum = (a: Row[], field: string) =>
	field === "qty"
		? a.reduce((s, r) => s + Math.round(Number(r[field] || 0) * 1000), 0) / 1000
		: a.reduce((s, r) => s + (r[field] || 0), 0);
export const methods = [
	"نقدي",
	"تحويل بنكي",
	"بطاقة",
	"ذمم",
	"أقساط",
	"شيك",
	"دفع مختلط",
];
