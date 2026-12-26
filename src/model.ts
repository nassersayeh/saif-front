import { lineValue, sum, type Row } from "./shared";
export const cols: Row = {
	product:
		"name barcode category supplier cost price stock sold profit margin status",
	stock:
		"name sku barcode category supplier stock sold purchased returned value saleValue profit status",
	sale: "id name date total discount paid pending remaining method status due",
	customer: "name phone count total paid balance scheduled overdue last status",
	supplier:
		"name phone products count initial total paid payable supplierCredit last",
	receipt: "id name date amount method notes status",
	expense: "date category name amount method account notes",
	account: "name category balance",
	installment: "name invoice total down due amount paid remaining status",
	cheque: "direction name number bank owner amount ref issue due status",
	return: "id name date invoice total refund notes",
	audit: "time user kind key",
	movement: "date ref before qty stock reason document user",
	journal: "date ref kind account party debit credit",
};
cols.purchase = cols.sale;
cols.voucher = cols.receipt;
export function model(
	rows: Row[],
	accounts: string[],
	today: string,
	from: string,
	to: string,
) {
	const all = (k: string) => rows.filter((r) => r.k === k),
		within = (r: Row) => (!from || r.date >= from) && (!to || r.date <= to);
	const byId = new Map(
		rows
			.filter((r) =>
				["supplier", "customer", "product", "sale", "purchase"].includes(r.k),
			)
			.map((r) => [r.id, r]),
	);
	const name = (id: string) => byId.get(id)?.name || id;
	const data: Row = {};
	for (const k of Object.keys(cols)) data[k] = all(k).filter(within);
	for (const k of ["receipt", "voucher"])
		data[k] = data[k].map((r: Row) => ({
			...r,
			status: r.cancelled ? "ملغى" : "مرحّل",
		}));
	const cash = [...accounts.slice(0, 2), ...all("account").map((a) => a.id)];
	const ledger: Row[] = all("journal").flatMap((j) =>
		j.lines.map((l: Row) => ({
			...j,
			...l,
			partyId: l.party,
			party: name(l.party),
			debit: Math.max(l.value, 0),
			credit: Math.max(-l.value, 0),
		})),
	);
	data.journal = ledger.filter(within);
	const bal = (a: string, lines: Row[] = data.journal) =>
		sum(
			lines.filter((l) => l.account === a),
			"value",
		);
	const totals = (lines: Row[]) => {
		const b = (a: string) =>
			bal(
				a,
				lines.filter((l) => l.kind !== "close"),
			);
		const revenue = 0 - b("المبيعات") - b("خصم") - b("مردودات"),
			gross = revenue - b("تكلفة المبيعات"),
			expenses = b("مصاريف");
		return {
			revenue,
			gross,
			expenses,
			net: gross - expenses,
			flow: sum(
				lines.filter((l) => cash.includes(l.account)),
				"value",
			),
		};
	};
	const trial = (lines: Row[]) =>
		[...accounts, ...cash.slice(2)].map((account) => {
			const matches = lines.filter((l) => l.account === account);
			return {
				account,
				debit: sum(matches, "debit"),
				credit: sum(matches, "credit"),
				balance: bal(account, lines),
			};
		});
	data.account = cash.map((a) => ({
		name: a,
		category: all("account").find((r) => r.id === a)?.category || a,
		balance: bal(a, ledger),
		k: "account",
		id: a,
	}));
	const invoices = (k: string): Row[] =>
		all(k).map((r) => ({
			...r,
			status: r.cancelled
				? "ملغاة"
				: !r.remaining
					? "مدفوعة بالكامل"
					: r.paid
						? "مدفوعة جزئياً"
						: "غير مدفوعة",
			profit: r.total - r.tax - r.cost,
		}));
	const sales = invoices("sale"),
		purchases = invoices("purchase");
	data.sale = sales.filter(within);
	data.purchase = purchases.filter(within);
	data.return = [...data.return, ...all("cancel").filter(within)];
	const plans: Row[] = sales.flatMap((r) =>
		r.schedule.map((s: Row) => ({
			...s,
			k: "installment",
			id: r.id,
			party: r.party,
			name: r.name,
			invoice: r.id,
			date: s.due,
			down: r.down,
			total: r.total,
			remaining: s.amount - s.paid,
			status:
				s.paid === s.amount
					? "مدفوع"
					: s.due < today
						? "متأخر"
						: s.paid
							? "جزئي"
							: s.due === today
								? "اليوم"
								: "قادم",
		})),
	);
	data.installment = plans.filter(within);
	data.cheque = data.cheque.map((r: Row) => ({
		...r,
		name: name(r.party),
		direction: r.incoming ? "وارد" : "صادر",
	}));
	for (const k of ["customer", "supplier"]) {
		data[k] = all(k).map((p) => {
			const bills = (k === "customer" ? sales : purchases).filter(
				(r) => r.party === p.id,
			);
			const plan = plans.filter((s) => s.party === p.id);
			return {
				...p,
				...(k === "supplier"
					? {
							payable: Math.max(0, p.balance),
							supplierCredit: Math.max(0, -p.balance),
						}
					: {}),
				count: bills.length,
				total: sum(bills, "total") - sum(bills, "refund"),
				paid:
					(p.initial || 0) +
					sum(bills, "total") -
					sum(bills, "refund") -
					sum(bills, "pending") -
					p.balance,
				available: p.limit ? p.limit - p.balance : undefined,
				products: all("product").filter((r) => r.supplier === p.id).length,
				last: bills[0]?.date,
				scheduled: sum(plan, "remaining"),
				overdue: sum(
					plan.filter((s) => s.due < today),
					"remaining",
				),
				status: p.balance
					? k === "customer"
						? "مدين"
						: p.balance > 0
							? "عليك للمورد"
							: "لك عند المورد"
					: "مسدد",
			};
		});
	}
	const details: Row[] = [...sales, ...purchases].flatMap((r) =>
		r.items.map((i: Row) => ({
			...i,
			k: r.k,
			invoice: r.id,
			date: r.date,
			party: r.party,
			phone: byId.get(r.party)?.phone,
			customer: r.name,
			total: r.total,
			paid: r.paid,
			remaining: r.remaining,
			method: r.method,
			status: r.status,
			revenue: i.value - i.tax,
			profit: i.value - i.tax - i.cost,
		})),
	);
	const activity: Row[] = [
		...details.filter((i) => i.k === "sale"),
		...data.return
			.filter((r: Row) => r.status === "sale")
			.flatMap((r: Row) =>
				r.items.map((i: Row) => ({
					...i,
					date: r.date,
					invoice: r.invoice,
					party: r.party,
					customer: r.name,
					category: byId.get(i.id)?.category,
					qty: -i.qty,
					revenue: i.tax - i.value,
					profit: i.tax - i.value + i.cost,
				})),
			),
	].filter(within);
	data.stock = data.product = all("product").map((p) => {
		const moves = all("movement").filter((m) => m.ref === p.id);
		return {
			...p,
			supplierId: p.supplier,
			supplierName: name(p.supplier),
			saleValue: lineValue(p.price || 0, p.stock),
			purchased: sum(
				moves.filter((m) => m.reason === "purchase"),
				"qty",
			),
			returned: sum(
				moves.filter(
					(m) => ["return", "cancel"].includes(m.reason) && m.qty > 0,
				),
				"qty",
			),
			profit: p.price - p.cost,
			margin: p.price
				? `${(((p.price - p.cost) * 100) / p.price).toFixed(1)}%`
				: "—",
			status: p.archived
				? "مؤرشف"
				: !p.stock
					? "نفد"
					: p.stock <= p.min
						? "منخفض"
						: "متوفر",
		};
	});
	const group = (items: Row[], key: string, len = 100) =>
		Array.from(
			new Set(items.map((r) => String(r[key] || "—").slice(0, len))),
		).map((name) => {
			const sub = items.filter(
				(r) => String(r[key] || "—").slice(0, len) === name,
			);
			return {
				name,
				qty: sum(sub, "qty"),
				revenue: sum(sub, "revenue"),
				profit: sum(sub, "profit"),
				amount: sum(sub, "down"),
			};
		});
	const top = group(activity, "name").sort((a, b) => b.qty - a.qty);
	const chart = (len: number) =>
		Array.from(
			new Set<string>(data.journal.map((l: Row) => l.date.slice(0, len))),
		)
			.sort()
			.map((date) => ({
				name: date,
				...totals(data.journal.filter((l: Row) => l.date.startsWith(date))),
			}));
	const banks = new Set([
		"البنك",
		...all("account")
			.filter((a) => a.category === "بنك")
			.map((a) => a.id),
	]);
	function balances(end = "") {
		const through = (a: Row) => !end || a.date <= end;
		const entries = ledger.filter(through);
		return {
			initialCash: sum(all("capital").filter(through), "amount"),
			cashNow: sum(
				entries.filter(
					(l) => cash.includes(l.account) && !banks.has(l.account),
				),
				"value",
			),
			bankNow: sum(
				entries.filter((l) => banks.has(l.account)),
				"value",
			),
			qty: sum(all("movement").filter(through), "qty"),
			value: bal("المخزون", entries),
		};
	}
	const position = balances();
	const reports: Row = {};
	function report(
		label: string,
		rs: Row[],
		columns = "name qty revenue profit",
	) {
		reports[label] = { rows: rs, cols: columns };
	}
	report(
		"ملخص السيولة والمخزون",
		[{ date: to || today, ...balances(to), ...totals(data.journal) }],
		"date initialCash cashNow bankNow qty value revenue gross expenses net",
	);
	for (const [i, s] of ["يومية", "شهرية", "سنوية"].entries())
		report(`مبيعات ${s}`, group(activity, "date", [10, 7, 4][i]));
	for (const [k, s] of Object.entries({
		name: "الصنف",
		customer: "الزبون",
		category: "التصنيف",
		invoice: "الفاتورة",
	}))
		report(`المبيعات والربح حسب ${s}`, group(activity, k));
	report("الأكثر مبيعًا", top);
	report(
		"بطيئة الحركة",
		data.product.filter((p: Row) => !activity.some((i) => i.id === p.id)),
		cols.stock,
	);
	const low = data.product.filter((p: Row) => !p.archived && p.stock <= p.min);
	report("تقييم المخزون", data.stock, cols.stock);
	report("قرب النفاد", low, cols.stock);
	for (const k of [
		"customer",
		"supplier",
		"installment",
		"cheque",
		"expense",
		"movement",
		"journal",
	])
		report(
			(
				{
					customer: "ذمم الزبائن",
					supplier: "ذمم الموردين",
					installment: "الأقساط",
					cheque: "الشيكات",
					expense: "المصاريف",
					movement: "حركات المخزون",
					journal: "دفتر الأستاذ",
				} as Row
			)[k],
			data[k],
			cols[k],
		);
	for (const k of ["sale", "purchase"])
		report(
			k === "sale" ? "أعمار الذمم المدينة" : "أعمار الذمم الدائنة",
			data[k]
				.filter((b: Row) => b.remaining)
				.map((b: Row) => ({
					...b,
					days: Math.floor(
						(Date.parse(today) - Date.parse(b.due || b.date)) / 86400000,
					),
				})),
			"id name date due days remaining pending",
		);
	report(
		"الأقساط المتأخرة",
		data.installment.filter((s: Row) => s.status === "متأخر"),
		cols.installment,
	);
	report("ميزان المراجعة", trial(data.journal), "account debit credit balance");
	const cumulative = ledger.filter((l) => !to || l.date <= to);
	report(
		"الميزانية العمومية",
		[
			...trial(cumulative).filter(
				(r) => !accounts.slice(8, 13).includes(r.account),
			),
			{
				account: "نتيجة الفترة",
				balance:
					-totals(cumulative.filter((l) => l.kind !== "close")).net -
					bal("أرباح محتجزة", cumulative),
			},
		],
		"account balance",
	);
	report(
		"التدفق النقدي",
		data.journal.filter((l: Row) => cash.includes(l.account)),
		cols.journal,
	);
	report(
		"ضريبة",
		data.journal.filter((l: Row) => l.account === "ضريبة"),
		cols.journal,
	);
	report(
		"الأرباح والخسائر",
		[totals(data.journal)],
		"revenue gross expenses net",
	);
	return {
		position,
		data,
		activity,
		ledger,
		details,
		reports,
		low,
		top,
		daily: chart(10),
		monthly: chart(7),
		methods: group(data.sale, "method"),
		...totals(data.journal),
		sales,
		plans,
		byId,
		cash,
	};
}
