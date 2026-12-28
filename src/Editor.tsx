import { useState, useEffect, useRef } from "react";
import { Plus, X, Camera } from "lucide-react";
import {
	actions,
	methods,
	amount,
	cents,
	mul, roundQty, lineValue,
	sum,
	api,
	type Row,
} from "./shared";
import { Barcode } from "./Table";
function quantityInput(value: string) {
	return value.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632)).replace(/[٫,،]/g, ".");
}
function parseQty(value: unknown) {
	const q = Number(value || 0);
	if ((!!value && !/^\d*\.?\d{0,3}$/.test(String(value))) || !Number.isFinite(q) || q < 0 || q > 1e7 || roundQty(q) !== q)
		throw Error("أدخل كمية موجبة حتى ثلاث خانات عشرية");
	return q;
}
const money = "cost price opening limit amount discount extra tax".split(" ");
const labels: Row = {
	name: "الاسم",
	phone: "الهاتف",
	address: "العنوان",
	email: "البريد الإلكتروني",
	notes: "الملاحظات / السبب",
	company: "الشركة",
	whatsapp: "واتساب",
	limit: "حد الائتمان",
	opening: "الرصيد الافتتاحي",
	category: "التصنيف",
	sku: "SKU",
	barcode: "الباركود",
	supplier: "المورد",
	unit: "الوحدة",
	cost: "التكلفة",
	price: "سعر البيع",
	qty: "الكمية",
	min: "حد التنبيه",

	party: "الطرف",
	ref: "مرجع المورد",
	method: "طريقة الدفع",
	account: "الحساب",
	to: "إلى حساب",
	amount: "المبلغ",
	date: "التاريخ",
	due: "الاستحقاق",
	discount: "الخصم",
	percent: "خصم نسبي %",
	extra: "تكاليف إضافية",
	bank: "البنك",
	owner: "صاحب الشيك",
	number: "رقم الشيك",
	status: "الحالة",
	issue: "الإصدار",
	damaged: "تالف",
	currency: "العملة",
	tax: "الضريبة % (صفر للتعطيل)",
	prefix: "بادئة الفاتورة",
	footer: "تذييل",
	zone: "المنطقة الزمنية",
	taxNo: "الرقم الضريبي",
	width: "عرض الملصق مم",
	height: "ارتفاع الملصق مم",
	paper: "الورق",
	image: "صورة",
	count: "عدد الأقساط",
	frequency: "التكرار",
	first: "أول قسط",
};
const groups: Row = {
	customer: "name phone whatsapp email address limit opening notes",
	supplier: "name company phone whatsapp email address opening notes",
	product:
		"name barcode sku category supplier cost price qty min unit notes image",
	expense: "category name amount method account image notes",
	account: "name category opening",
	transfer: "status account to amount notes",
	reconcile: "account amount notes",
	adjust: "status qty notes",
	close: "date",
	check: "status",
	settings:
		"name image phone address taxNo footer prefix currency tax zone method min paper width height",
};
const num = (v: any) => {
	try {
		return cents(v);
	} catch {
		return 0;
	}
};
function schedule(first: string, n: number, balance: number, freq: string) {
	if (!first || !n || n > 600 || balance <= 0) return [];
	return Array.from({ length: n }, (_, i) => {
		const d = new Date(first);
		if (freq === "أسبوعي") d.setUTCDate(d.getUTCDate() + 7 * i);
		else {
			const day = d.getUTCDate();
			d.setUTCDate(1);
			d.setUTCMonth(d.getUTCMonth() + i + 1, 0);
			d.setUTCDate(Math.min(day, d.getUTCDate()));
		}
		return {
			uid: crypto.randomUUID(),
			due: d.toISOString().slice(0, 10),
			amount: (Math.floor(balance / n) + (i < balance % n ? 1 : 0)) / 100,
		};
	});
}
export default function Editor({
	kind,
	source = {},
	rows,
	cfg,
	today,
	done,
	close,
	refresh,
}: any) {
	const sale = kind === "sale",
		invoice = sale || kind === "purchase",
		receipt = ["receipt", "voucher"].includes(kind),
		ret = ["return", "cancel"].includes(kind);
	const partyKind = sale || kind === "receipt" ? "customer" : "supplier";
	const list = (k: string) =>
		rows.filter((r: Row) => r.k === k && (!r.archived || receipt));
	const products = list("product").filter((p: Row) => !p.archived);
	const [nested, nest] = useState(""),
		[busy, wait] = useState(false),
		[error, fail] = useState(""),
		[search, find] = useState("");
	const token = useRef(crypto.randomUUID()),
		last = useRef("");
	const draft = `draft-${rows.find((r: Row) => r.k === "capital")?.time || "legacy"}-${kind}`;
	const [f, set] = useState<Row>(() => {
		if (invoice && sessionStorage[draft])
			return JSON.parse(sessionStorage[draft]);
		const edit = ["product", "supplier", "customer", "settings"].includes(kind);
		const data: Row = edit
			? { ...source, date: today, ref: source.ref || "" }
			: { id: source.id };
		for (const k of money) if (data[k] != null) data[k] /= 100;
		return {
			method: cfg.method || "نقدي",
			unit: "قطعة",
			min: cfg.min || 0,
			date: today,
			first: today,
			frequency: "شهري",
			count: 3,
			discount: 0,
			items: [],
			alloc: {},
			...data,
			party: receipt ? source.party || source.id || "" : "",
			status: ret
				? source.k
				: kind === "transfer"
					? "تحويل"
					: kind === "check"
						? "محصل"
						: "زيادة",
		};
	});
	const change = (v: Row) => set((a) => ({ ...a, ...v }));
	useEffect(() => {
		if (!invoice) return;
		sessionStorage[draft] = JSON.stringify(f);
		const guard = (e: BeforeUnloadEvent) => {
			if (f.items.length) {
				e.preventDefault();
				e.returnValue = true;
			}
		};
		window.addEventListener("beforeunload", guard);
		return () => window.removeEventListener("beforeunload", guard);
	}, [f, invoice, draft]);
	const accounts = [
		"الصندوق",
		"البنك",
		...list("account").map((r: Row) => r.id),
	];
	const options: Row = {
		method: invoice || kind === "settings" ? methods : methods.slice(0, 3),
		account: accounts,
		to: [...accounts, "رأس المال"],
		paper: ["A4", "80mm"],
		frequency: ["شهري", "أسبوعي", "مخصص"],
		status:
			kind === "transfer"
				? ["تحويل", "إيداع"]
				: kind === "check"
					? ["مودع", "محصل", "مرتجع", "ملغى"]
					: ["زيادة", "تصحيح بالنقص", "تالف", "فقدان"],
		category: kind === "account" ? ["صندوق", "بنك"] : null,
	};
	const fields = (s: string) =>
		s
			.split(" ")
			.filter(Boolean)
			.map((k) => {
				if (kind === "transfer" && f.status === "إيداع" && k === "to")
					return null;
				if (
					source.id &&
					["product", "supplier", "customer"].includes(kind) &&
					["cost", "opening", "qty"].includes(k)
				)
					return null;
				const bool = ["percent", "damaged"].includes(k),
					date = ["date", "due", "first", "issue"].includes(k),
					fractional = k === "qty" || k === "min",
					numeric =
						money.includes(k) ||
						["min", "qty", "count", "width", "height"].includes(k);
				const update = (v: any) =>
					change({
						[k]: v,
						...(k === "party" ? { alloc: {} } : {}),
						...(k === "method"
							? {
									account: ["بطاقة", "تحويل بنكي"].includes(v)
										? "البنك"
										: "الصندوق",
									amount: undefined,
								}
							: {}),
					});
				const parties =
					k === "supplier" || k === "party"
						? list(k === "supplier" ? "supplier" : partyKind)
						: null;
				const suggestions =
					k === "category"
						? [
								...new Set([
									...(kind === "expense"
										? "إيجار،رواتب،كهرباء،مياه،إنترنت،مواصلات،تسويق،صيانة،مصاريف تشغيلية،مصاريف أخرى".split(
												"،",
											)
										: []),
									...list(kind).map((p: Row) => p.category),
								]),
							]
						: [];
				return (
					<label key={k} htmlFor={kind + k}>
						{k === "amount" && invoice
							? sale
								? "المبلغ المستلم"
								: "المبلغ المدفوع فعليًا للمورد"
							: k === "opening" && kind === "supplier"
								? "دين سابق عليك قبل أي فاتورة (اتركه صفرًا إن لم يوجد)"
								: k === "opening" && invoice
									? "جزء البنك"
									: labels[k]}
						{parties ? (
							<>
								<input
									id={kind + k}
									list={k}
									placeholder={sale ? "زبون نقدي" : "بحث بالاسم أو الهاتف"}
									value={f[k] || ""}
									onChange={(e) => update(e.target.value)}
								/>
								<datalist id={k}>
									{parties.map((r: Row) => (
										<option key={r.id} value={r.id}>
											{r.name} {r.phone}
										</option>
									))}
								</datalist>
								<small>{parties.find((p: Row) => p.id === f[k])?.name}</small>
							</>
						) : options[k] ? (
							<select
								id={kind + k}
								value={f[k] || options[k][0]}
								onChange={(e) => update(e.target.value)}
							>
								{options[k].map((o: string) => (
									<option key={o}>{o}</option>
								))}
							</select>
						) : k === "image" ? (
							<input
								id={kind + k}
								type="file"
								accept="image/png,image/jpeg,image/webp"
								onChange={async (e) => {
									const file = e.target.files?.[0];
									if (!file) return;
									try {
										const img = await createImageBitmap(file);
										const c = document.createElement("canvas");
										c.width = 360;
										c.height = Math.max(
											1,
											Math.min(360, (img.height * 360) / img.width),
										);
										c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
										update(c.toDataURL("image/webp", 0.8));
									} catch {
										fail("صورة غير صالحة");
									}
								}}
							/>
						) : (
							<>
								<input
									id={kind + k}
									type={
										bool
											? "checkbox"
											: date
												? "date"
												: numeric && !fractional
													? "number"
													: "text"
									}
									list={suggestions.length ? "cats" : undefined}
									min="0"
									inputMode={fractional ? "decimal" : undefined}
									step={money.includes(k) ? ".01" : "1"}
									checked={!!f[k]}
									placeholder={
										k === "amount" && invoice && f.method === "نقدي"
											? String(defaultPayment / 100)
											: undefined
									}
									value={f[k] ?? ""}
									onChange={(e) =>
										update(
											bool
												? e.target.checked
												: fractional ? quantityInput(e.target.value) : numeric && !money.includes(k)
													? Number(e.target.value)
													: e.target.value,
										)
									}
								/>
								{suggestions.length > 0 && (
									<datalist id="cats">
										{suggestions.map((c) => (
											<option key={c} value={c} />
										))}
									</datalist>
								)}
							</>
						)}
					</label>
				);
			});
	const lines: Row[] = f.items;
	function add(p: Row) {
		if (!p) return fail("لم يُعثر على الصنف");
		find("");
		fail("");
		const i = lines.findIndex((l) => l.id === p.id);
		const current = Number(lines[i]?.qty || 0);
		if (sale && current >= p.stock)
			return fail("الكمية غير كافية");
		const qty = roundQty(Math.min(current + 1, sale ? p.stock : Infinity));
		if (i >= 0) edit(i, { qty });
		else
			change({
				items: [
					...lines,
					{ id: p.id, qty, price: (sale ? p.price : p.cost) / 100 },
				],
			});
	}
	function edit(i: number, v: Row) {
		change({ items: lines.map((l, j) => (i === j ? { ...l, ...v } : l)) });
	}
	const base = lines.reduce((a, l) => a + lineValue(num(l.price), Number(l.qty) || 0), 0),
		discount = f.percent ? mul(base, num(f.discount), 10000) : num(f.discount),
		tax = sale ? mul(base - discount, cfg.tax || 0, 10000) : 0,
		total = base - discount + tax + num(f.extra);
	const cash = f.method === "نقدي";
	const supplierBalance =
		list("supplier").find((r: Row) => r.id === f.party)?.balance || 0;
	const defaultPayment = cash
		? Math.max(0, sale ? total : total + Math.min(0, supplierBalance))
		: 0;
	const entered =
		f.method === "ذمم"
			? 0
			: f.amount == null || f.amount === ""
				? defaultPayment
				: num(f.amount);
	const paid = sale ? Math.min(total, entered) : entered;
	const remaining = invoice
		? Math.max(0, total - paid + (sale ? 0 : Math.min(0, supplierBalance)))
		: source.remaining;
	const afterPayment = supplierBalance + (invoice ? total : 0) - paid;
	const supplierSummary = (
		<div>
			قبل العملية · {supplierBalance < 0 ? "لك" : "عليك"}{" "}
			{amount(Math.abs(supplierBalance))} · بعد العملية ·{" "}
			{afterPayment < 0 ? "لك عند المورد" : "عليك للمورد"}{" "}
			{amount(Math.abs(afterPayment))}
		</div>
	);
	const plan = kind === "reschedule" || (invoice && f.method === "أقساط");
	const installments =
		f.custom || schedule(f.first, f.count, remaining, f.frequency);
	const match = products.filter((p: Row) =>
		[p.sku, p.barcode, p.name]
			.join(" ")
			.toLowerCase()
			.includes(search.toLowerCase()),
	);
	const customer = kind === "receipt" && list("customer").find((r: Row) => r.id === f.party);
	const orders = list(kind === "receipt" ? "sale" : "purchase").filter(
		(r: Row) => r.party === f.party && r.remaining > r.pending,
	);
	async function submit() {
		if (busy) return;
		wait(true);
		fail("");
		try {
			const body: Row = {
				...f,
				category: f.category || (kind === "account" ? "صندوق" : ""),
				paper: f.paper || "A4",
				to: f.to || accounts[0],
				kind,
				qty: parseQty(f.qty),
				min: parseQty(f.min),
				items: lines.map((l) => ({ ...l, qty: parseQty(l.qty), price: cents(l.price) })),
				account: f.account || "الصندوق",
			};
			for (const k of money) body[k] = cents(f[k]);
			if (invoice) {
				for (const item of body.items) {
					if (!item.qty) throw Error("أدخل كمية أكبر من صفر");
					if (sale && item.qty > products.find((p: Row) => p.id === item.id)?.stock)
						throw Error("الكمية غير كافية");
				}
				if (f.method === "أقساط" && !sale) throw Error("الأقساط للمبيعات فقط");
				if (
					total < 0 ||
					(((sale && !cash) || f.method === "شيك") && body.amount > total)
				)
					throw Error("تحقق من المجموع والدفعة");
				if (
					!sale &&
					paid > total &&
					!confirm(
						"تأكيد دفع " +
							amount(paid) +
							" للمورد؟ تُسدّد الزيادة الديون السابقة ثم تُسجّل رصيدًا لك.",
					)
				)
					return;
				body.amount = paid;
				if (f.method !== "دفع مختلط") body.opening = 0;
				if (f.method === "ذمم") body.amount = 0;
			}
			if (plan) {
				body.schedule = installments.map((s: Row) => ({
					...s,
					amount: cents(s.amount),
				}));
				if (sum(body.schedule, "amount") !== remaining)
					throw Error("مجموع الأقساط لا يطابق الرصيد");
			}
			if (
				kind === "supplier" &&
				!source.id &&
				body.opening &&
				!confirm(
					"سيضاف " +
						amount(body.opening) +
						" كدين سابق عليك للمورد، مستقل عن فواتير الشراء. هل تؤكد؟",
				)
			)
				return;
			if (receipt)
				body.allocations = Object.entries(f.alloc)
					.filter(([, a]) => num(a))
					.map(([id, a]) => ({ id, amount: cents(a) }));
			if (
				["cancel", "close", "return", "reconcile", "check"].includes(kind) &&
				!confirm(
					kind === "cancel"
						? "تأكيد إلغاء " + source.id + " وعكس المخزون والقيد المالي؟"
						: "تأكيد العملية وترحيلها؟",
				)
			)
				return;
			if (last.current !== JSON.stringify(body)) {
				last.current = JSON.stringify(body);
				const prior =
					invoice && sessionStorage[draft + "-request"]
						? JSON.parse(sessionStorage[draft + "-request"])
						: null;
				token.current =
					prior?.payload === last.current ? prior.token : crypto.randomUUID();
				if (invoice)
					sessionStorage[draft + "-request"] = JSON.stringify({
						payload: last.current,
						token: token.current,
					});
			}
			const result = await api("records", body, token.current);
			if (invoice) {
				sessionStorage.removeItem(draft);
				sessionStorage.removeItem(draft + "-request");
			}
			await done(result);
		} catch (e: any) {
			fail(e.message);
		} finally {
			wait(false);
		}
	}
	const video = useRef<HTMLVideoElement>(null);
	async function scan() {
		try {
			const reader = new (window as any).BarcodeDetector({
				formats: ["code_128"],
			});
			const stream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: "environment" },
			});
			try {
				video.current!.srcObject = stream;
				await video.current?.play();
				for (let i = 0; i < 100 && video.current; i++) {
					await new Promise((r) => setTimeout(r, 120));
					const [code] = await reader.detect(video.current);
					if (code) {
						add(products.find((p: Row) => p.barcode === code.rawValue));
						return;
					}
				}
			} finally {
				stream.getTracks().forEach((t) => {
					t.stop();
				});
				if (video.current) video.current.srcObject = null;
			}
		} catch {
			fail("الكاميرا أو قارئ الباركود غير متاح");
		}
	}
	return (
		<div
			role="application"
			className="editor card"
			onKeyDown={(e) => {
				if (e.key === "F9") {
					e.preventDefault();
					submit();
				}
			}}
		>
			<header>
				<h2>{sale ? "فاتورة مبيعات جديدة" : actions[kind]}</h2>
				<button type="button" onClick={close}>
					<X />
				</button>
			</header>
			<div className="gridForm">
				{fields(groups[kind] || "")}
				{kind === "product" && (
					<>
						<button
							type="button"
							onClick={() =>
								change({
									barcode: crypto.randomUUID().replaceAll("-", "").slice(0, 14),
								})
							}
						>
							توليد باركود
						</button>
						<button type="button" onClick={() => nest("supplier")}>
							مورد جديد
						</button>
						{f.barcode && <Barcode code={f.barcode} />}
					</>
				)}
				{invoice && (
					<>
						{fields("party date")}
						{sale && !f.party ? fields("name phone") : !sale && fields("ref")}
						<div className="wide flex gap-2">
							<input
								id="scan"
								placeholder="ابحث عن صنف أو امسح الباركود ثم اضغط Enter"
								value={search}
								onChange={(e) => find(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter")
										add(
											products.find((p: Row) => p.barcode === search) ||
												match[0],
										);
								}}
							/>
							<button type="button" onClick={scan}>
								<Camera />
							</button>
							<button type="button" onClick={() => nest("product")}>
								<Plus />
								صنف
							</button>
						</div>
						<video
							ref={video}
							muted
							playsInline
							className="max-w-40 h-auto empty:invisible"
							style={{ height: video.current?.srcObject ? 110 : 0 }}
						/>
						<div className="wide flex flex-wrap gap-2">
							{match.slice(0, 6).map((p: Row) => (
								<button type="button" key={p.id} onClick={() => add(p)}>
									{p.name} · {p.stock}
								</button>
							))}
						</div>
						{lines.map((l, i) => {
							const p = products.find((p: Row) => p.id === l.id);
							return (
								<div className="line wide" key={l.id}>
									<b>
										{p?.name} ({p?.stock})
									</b>
									<label>
										الكمية
										<input
											type="text" inputMode="decimal" required
											placeholder="6.5"
											value={l.qty}
											onChange={(e) => edit(i, { qty: quantityInput(e.target.value) })}
										/>
									</label>
									<label>
										السعر
										<input
											type="number"
											step=".01"
											value={l.price}
											onChange={(e) => edit(i, { price: e.target.value })}
										/>
									</label>
									<b>{amount(lineValue(num(l.price), Number(l.qty) || 0))}</b>
									<button
										type="button"
										onClick={() =>
											change({ items: lines.filter((a) => a !== l) })
										}
									>
										<X />
									</button>
								</div>
							);
						})}
						{fields(
							`discount percent method account due ${!sale ? "extra " : ""}${f.method !== "ذمم" ? "amount " : ""}${f.method === "شيك" ? "number bank owner issue " : f.method === "دفع مختلط" ? "opening " : ""}`,
						)}
						<div className="summary wide">
							الأصناف {lines.length} · الكمية {sum(lines, "qty")} · المجموع{" "}
							{amount(base)} · الخصم {amount(discount)} · الضريبة {amount(tax)}
							<h2>
								الإجمالي {amount(total)} {cfg.currency}
							</h2>
							متبقي الفاتورة {amount(remaining)} ·{" "}
							{f.method === "شيك" ? "قيمة الشيك المعلّق" : "الدفعة"}{" "}
							{amount(paid)}
							{sale && cash && (
								<> · الباقي نقدًا {amount(Math.max(0, entered - total))}</>
							)}
							{!sale && supplierSummary}
							{cash &&
								(f.amount == null || f.amount === "") &&
								" · دفعة تلقائية، أدخل 0 إذا لم تدفع"}
						</div>
					</>
				)}
				{plan && (
					<>
						{fields("count first frequency")}
						<button type="button" onClick={() => change({ custom: null })}>
							إعادة التوزيع
						</button>
						{installments.map((s: Row, i: number) => (
							<div key={s.uid}>
								{["due", "amount"].map((k) => (
									<input
										key={k}
										type={k === "due" ? "date" : "number"}
										value={s[k]}
										onChange={(e) =>
											change({
												custom: installments.map((r: Row, j: number) =>
													i === j ? { ...r, [k]: e.target.value } : r,
												),
											})
										}
									/>
								))}
							</div>
						))}
					</>
				)}
				{receipt && (
					<>
						{fields(
							"party amount method account notes " +
								(kind === "voucher" && !f.party ? "name category ref" : ""),
						)}
						{customer && (
							<div className="summary wide">
								رصيد الزبون {amount(customer.balance)} ₪ · المتبقي بعد القبض {amount(customer.balance - num(f.amount))} ₪
								<br />
								{num(f.amount) > customer.balance
									? "المبلغ أكبر من الرصيد المتاح للقبض."
									: "تخصيص الفواتير اختياري. يُوزّع الباقي على أقدم الفواتير ثم الدين الافتتاحي."}
							</div>
						)}
						{kind === "voucher" && f.party && (
							<div className="summary wide">
								{supplierSummary}بعد التخصيص اليدوي يُوزّع الباقي على أقدم
								الفواتير ثم الدين الافتتاحي، وتُحفظ الزيادة رصيدًا لك.
							</div>
						)}
						{orders.map((o: Row) => (
							<label key={o.id}>
								{o.id} · {amount(o.remaining - o.pending)}
								<input
									type="number"
									step=".01"
									value={f.alloc[o.id] || ""}
									onChange={(e) =>
										change({ alloc: { ...f.alloc, [o.id]: e.target.value } })
									}
								/>
							</label>
						))}
					</>
				)}
				{kind === "cancel" && (
					<section className="summary wide">
						<h3>
							إلغاء {source.id} · {source.name}
						</h3>
						{source.pending > 0 ? (
							<strong>سوِّ الشيك المعلّق قبل الإلغاء.</strong>
						) : (
							<>
								سيتم{" "}
								{source.k === "sale"
									? "إرجاع الكميات المتبقية إلى المخزون وردّ المبلغ للزبون"
									: "سحب الكميات المتبقية من المخزون وتسجيل استرداد المبلغ من المورد"}
								. سيبقى المستند ضمن الفواتير الملغاة.
								<p>
									المبلغ النقدي{" "}
									{amount(
										Math.max(
											0,
											source.total - source.refund - source.remaining,
										),
									)}{" "}
									{cfg.currency} · تخفيض الذمة {amount(source.remaining)}{" "}
									{cfg.currency}
								</p>
								أدخل سبب الإلغاء واختر الحساب الذي تم فيه ردّ المبلغ.
							</>
						)}
					</section>
				)}
				{ret && (
					<>
						{fields(
							`notes account ${sale ? "" : source.k === "sale" && kind === "return" ? "damaged" : ""}`,
						)}
						{kind === "return" &&
							source.items.map((i: Row) => (
								<label key={i.id}>
									{i.name} · {roundQty(i.qty - i.returned)}
									<input
										type="text" inputMode="decimal"
										onChange={(e) =>
											change({
												items: [
													...lines.filter((l) => l.id !== i.id),
													{ id: i.id, qty: quantityInput(e.target.value) },
												],
											})
										}
									/>
								</label>
							))}
					</>
				)}
			</div>
			<strong>{error}</strong>
			<footer>
				{invoice && (
					<button
						type="button"
						onClick={() => {
							if (confirm("مسح المسودة؟")) {
								{
									sessionStorage.removeItem(draft);
									sessionStorage.removeItem(draft + "-request");
								}
								location.reload();
							}
						}}
					>
						مسح المسودة
					</button>
				)}
				<button
					type="button"
					disabled={busy}
					onClick={submit}
					className="primary"
				>
					{kind === "cancel"
						? "تأكيد إلغاء الفاتورة"
						: sale
							? "إنشاء الفاتورة"
							: "حفظ"}
				</button>
			</footer>
			{nested && (
				<div className="overlay">
					<Editor
						kind={nested}
						rows={rows}
						cfg={cfg}
						today={today}
						close={() => nest("")}
						done={async (r: Row) => {
							await refresh();
							if (nested === "supplier") change({ supplier: r.key });
							nest("");
						}}
					/>
				</div>
			)}
		</div>
	);
}
