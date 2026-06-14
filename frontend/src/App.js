import React, { useEffect, useState, useMemo, useCallback } from "react";
import axios from "axios";
import "./App.css";

const API_BASE = process.env.REACT_APP_API_URL || "";
const api = axios.create({ baseURL: API_BASE });

const CATEGORIES = ["Electronics", "Clothing", "Food", "Books", "General"];

const formatApiError = (detail) => {
  if (!detail) return "Operation failed";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((e) => e.msg || "Validation error").join(". ");
  if (typeof detail === "object" && detail.msg) return detail.msg;
  return "Operation failed";
};

const currency = (n) => (typeof n === "number" ? n.toFixed(2) : Number(n || 0).toFixed(2));

const categoryIcon = (cat) => {
  const icons = { Electronics: "⚡", Clothing: "👕", Food: "🍎", Books: "📚", General: "📦" };
  return icons[cat] || "📦";
};

const emptyForm = () => ({ name: "", description: "", price: "", quantity: "", category: "General" });

function App() {
  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [editId, setEditId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [sortField, setSortField] = useState("id");
  const [sortDirection, setSortDirection] = useState("asc");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);
  const [viewMode, setViewMode] = useState("grid");
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");
  const showToast = (type, text) => setToast({ type, text });
  const hasFilters = !!(filter || categoryFilter || lowStockOnly);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get("/stats");
      setStats(res.data);
    } catch { /* optional */ }
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page_size: 200 };
      if (categoryFilter) params.category = categoryFilter;
      if (filter.trim()) params.search = filter.trim();
      if (lowStockOnly) params.low_stock = true;
      const res = await api.get("/products", { params });
      const data = res.data.items ?? res.data;
      setProducts(Array.isArray(data) ? data : []);
      fetchStats();
    } catch {
      showToast("error", "Failed to fetch products");
    }
    setLoading(false);
  }, [categoryFilter, filter, lowStockOnly, fetchStats]);

  useEffect(() => {
    const debounce = setTimeout(() => fetchProducts(), filter ? 300 : 0);
    return () => clearTimeout(debounce);
  }, [fetchProducts, filter]);

  const clearFilters = () => {
    setFilter("");
    setCategoryFilter("");
    setLowStockOnly(false);
  };

  const openAddForm = () => {
    setForm(emptyForm());
    setEditId(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditId(null);
    setForm(emptyForm());
  };

  const handleSort = (field) => {
    if (sortField === field) setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDirection("asc"); }
  };

  const sortedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      let aVal = a[sortField], bVal = b[sortField];
      if (["id", "price", "quantity"].includes(sortField)) { aVal = Number(aVal); bVal = Number(bVal); }
      else { aVal = String(aVal || "").toLowerCase(); bVal = String(bVal || "").toLowerCase(); }
      if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }, [products, sortField, sortDirection]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        price: Number(form.price),
        quantity: Number(form.quantity),
        category: form.category,
      };
      if (editId) {
        await api.put(`/products/${editId}`, payload);
        showToast("success", "Product updated");
      } else {
        const res = await api.post("/products", payload);
        showToast("success", `Product #${res.data.id} created`);
      }
      closeForm();
      fetchProducts();
    } catch (err) {
      showToast("error", formatApiError(err.response?.data?.detail));
    }
    setLoading(false);
  };

  const handleEdit = (product) => {
    setForm({
      name: product.name,
      description: product.description,
      price: product.price,
      quantity: product.quantity,
      category: product.category || "General",
    });
    setEditId(product.id);
    setDetailProduct(null);
    setFormOpen(true);
  };

  const adjustStock = async (id, delta) => {
    try {
      const res = await api.patch(`/products/${id}/stock`, { delta });
      setProducts((prev) => prev.map((p) => (p.id === id ? res.data : p)));
      if (detailProduct?.id === id) setDetailProduct(res.data);
      fetchStats();
    } catch (err) {
      showToast("error", formatApiError(err.response?.data?.detail));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setLoading(true);
    try {
      await api.delete(`/products/${deleteTarget.id}`);
      showToast("success", `"${deleteTarget.name}" deleted`);
      if (editId === deleteTarget.id) closeForm();
      if (detailProduct?.id === deleteTarget.id) setDetailProduct(null);
      fetchProducts();
    } catch {
      showToast("error", "Delete failed");
    }
    setDeleteTarget(null);
    setLoading(false);
  };

  const exportCsv = () => {
    const rows = sortedProducts.map((p) =>
      [p.id, p.name, p.description, p.category || "General", p.price, p.quantity]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
    );
    const csv = ["ID,Name,Description,Category,Price,Quantity", ...rows].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "stockflow-products.csv";
    a.click();
    showToast("success", "CSV exported");
  };

  const sortIcon = (field) => (sortField !== field ? "↕" : sortDirection === "asc" ? "↑" : "↓");

  const ProductActions = ({ p, compact }) => (
    <div className={`row-actions ${compact ? "row-actions-compact" : ""}`}>
      <div className="stock-stepper">
        <button type="button" className="btn btn-step" onClick={() => adjustStock(p.id, -1)}>−</button>
        <button type="button" className="btn btn-step" onClick={() => adjustStock(p.id, 1)}>+</button>
      </div>
      <button type="button" className="btn btn-icon btn-edit" onClick={() => handleEdit(p)}>✎</button>
      <button type="button" className="btn btn-icon btn-delete" onClick={() => setDeleteTarget(p)}>✕</button>
    </div>
  );

  return (
    <div className="app">
      <div className="bg-orb bg-orb-1" />
      <div className="bg-orb bg-orb-2" />

      {toast && (
        <div className={`toast toast-${toast.type}`} role="alert">
          <span className="toast-icon">{toast.type === "success" ? "✓" : "!"}</span>
          {toast.text}
        </div>
      )}

      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Delete product?</h3>
            <p><strong>{deleteTarget.name}</strong> will be permanently removed.</p>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={confirmDelete} disabled={loading}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {detailProduct && (
        <div className="modal-overlay" onClick={() => setDetailProduct(null)}>
          <div className="modal modal-detail" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setDetailProduct(null)}>×</button>
            <span className="detail-cat">{categoryIcon(detailProduct.category)} {detailProduct.category || "General"}</span>
            <h3>{detailProduct.name}</h3>
            <span className="detail-id">ID #{detailProduct.id}</span>
            <p className="detail-desc">{detailProduct.description}</p>
            <div className="detail-stats">
              <div><span>Price</span><strong>${currency(detailProduct.price)}</strong></div>
              <div><span>Stock</span><strong className={Number(detailProduct.quantity) <= 5 ? "text-warn" : ""}>{detailProduct.quantity}</strong></div>
              <div><span>Value</span><strong>${currency(detailProduct.price * detailProduct.quantity)}</strong></div>
            </div>
            <div className="detail-actions">
              <div className="stock-stepper stock-stepper-lg">
                <button type="button" className="btn btn-step" onClick={() => adjustStock(detailProduct.id, -1)}>−</button>
                <span>{detailProduct.quantity} units</span>
                <button type="button" className="btn btn-step" onClick={() => adjustStock(detailProduct.id, 1)}>+</button>
              </div>
              <button className="btn btn-primary" onClick={() => handleEdit(detailProduct)}>Edit Product</button>
            </div>
          </div>
        </div>
      )}

      {/* Form drawer */}
      <div className={`drawer-overlay ${formOpen ? "open" : ""}`} onClick={closeForm} />
      <aside className={`drawer ${formOpen ? "open" : ""}`}>
        <div className="drawer-header">
          <div>
            <h2>{editId ? "Edit Product" : "New Product"}</h2>
            <p className="drawer-sub">{editId ? `Updating #${editId}` : "ID will be assigned automatically"}</p>
          </div>
          <button className="modal-close" onClick={closeForm}>×</button>
        </div>
        <form onSubmit={handleSubmit} className="drawer-form">
          <label className="field">
            <span>Product name</span>
            <input type="text" name="name" placeholder="e.g. Wireless Mouse" value={form.name} onChange={handleChange} required />
          </label>
          <label className="field">
            <span>Category</span>
            <select name="category" value={form.category} onChange={handleChange}>
              {CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Description</span>
            <textarea name="description" placeholder="Brief product description" value={form.description} onChange={handleChange} required rows={4} />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Price ($)</span>
              <input type="number" name="price" placeholder="0.00" value={form.price} onChange={handleChange} required step="0.01" min="0" />
            </label>
            <label className="field">
              <span>Quantity</span>
              <input type="number" name="quantity" placeholder="0" value={form.quantity} onChange={handleChange} required min="0" />
            </label>
          </div>
          <div className="drawer-actions">
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Saving…" : editId ? "Save Changes" : "Create Product"}
            </button>
            <button className="btn btn-ghost" type="button" onClick={closeForm}>Cancel</button>
          </div>
        </form>
      </aside>

      {/* Shell */}
      <div className="shell">
        <header className="topbar">
          <div className="brand">
            <div className="brand-icon">◈</div>
            <div>
              <h1>StockFlow</h1>
              <p>Inventory Management</p>
            </div>
          </div>

          <div className="topbar-search">
            <span className="search-icon">⌕</span>
            <input
              type="text"
              placeholder="Search by name or description…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            {filter && <button className="search-clear" onClick={() => setFilter("")}>×</button>}
          </div>

          <div className="topbar-actions">
            <button className="btn btn-ghost btn-icon-only" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} title="Toggle theme">
              {theme === "dark" ? "☀" : "☾"}
            </button>
            <button className="btn btn-ghost" onClick={exportCsv} disabled={!products.length}>Export</button>
            <button className="btn btn-ghost" onClick={fetchProducts} disabled={loading}>
              <span className={loading ? "spin" : ""}>↻</span>
            </button>
            <button className="btn btn-primary btn-add" onClick={openAddForm}>+ Add Product</button>
          </div>
        </header>

        <section className="stats-strip">
          <div className="stat-pill">
            <span className="stat-pill-label">Products</span>
            <span className="stat-pill-value">{stats?.total_products ?? "—"}</span>
          </div>
          <div className="stat-pill stat-pill-accent">
            <span className="stat-pill-label">Value</span>
            <span className="stat-pill-value">${currency(stats?.inventory_value ?? 0)}</span>
          </div>
          <div className="stat-pill stat-pill-warn">
            <span className="stat-pill-label">Low Stock</span>
            <span className="stat-pill-value">{stats?.low_stock_count ?? 0}</span>
          </div>
          <div className="stat-pill stat-pill-danger">
            <span className="stat-pill-label">Out of Stock</span>
            <span className="stat-pill-value">{stats?.out_of_stock_count ?? 0}</span>
          </div>
          {stats?.top_product && (
            <div className="stat-pill stat-pill-muted">
              <span className="stat-pill-label">Top Seller</span>
              <span className="stat-pill-value stat-pill-text">{stats.top_product}</span>
            </div>
          )}
        </section>

        <main className="content">
          <div className="content-toolbar">
            <div className="category-tabs">
              <button className={`tab ${!categoryFilter ? "tab-active" : ""}`} onClick={() => setCategoryFilter("")}>All</button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  className={`tab ${categoryFilter === cat ? "tab-active" : ""}`}
                  onClick={() => setCategoryFilter(categoryFilter === cat ? "" : cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="content-toolbar-right">
              <label className="toggle-pill">
                <input type="checkbox" checked={lowStockOnly} onChange={(e) => setLowStockOnly(e.target.checked)} />
                Low stock
              </label>
              <div className="seg-control">
                <button className={viewMode === "grid" ? "seg-active" : ""} onClick={() => setViewMode("grid")}>Grid</button>
                <button className={viewMode === "table" ? "seg-active" : ""} onClick={() => setViewMode("table")}>List</button>
              </div>
            </div>
          </div>

          <div className="catalog">
            <div className="catalog-meta">
              <h2>
                {categoryFilter || "All Products"}
                <span className="catalog-count">{sortedProducts.length}</span>
              </h2>
              {hasFilters && (
                <button className="btn btn-link" onClick={clearFilters}>Clear filters</button>
              )}
            </div>

            {loading && products.length === 0 ? (
              <div className="skeleton-grid">
                {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="skeleton-card" />)}
              </div>
            ) : sortedProducts.length === 0 ? (
              <div className="empty-state">
                <div className="empty-visual" />
                <h3>{hasFilters ? "No matching products" : "Your catalog is empty"}</h3>
                <p>
                  {hasFilters
                    ? `Nothing found${categoryFilter ? ` in ${categoryFilter}` : ""}. Try a different filter or search.`
                    : "Create your first product to get started."}
                </p>
                {hasFilters ? (
                  <button className="btn btn-ghost" onClick={clearFilters}>Clear all filters</button>
                ) : (
                  <button className="btn btn-primary" onClick={openAddForm}>+ Add Product</button>
                )}
              </div>
            ) : viewMode === "grid" ? (
              <div className="product-grid">
                {sortedProducts.map((p) => (
                  <article
                    key={p.id}
                    className={`product-card ${editId === p.id ? "card-active" : ""} ${Number(p.quantity) === 0 ? "card-out" : ""}`}
                    onClick={() => setDetailProduct(p)}
                  >
                    <div className="card-header">
                      <span className="cat-badge">{p.category || "General"}</span>
                      <span className="id-pill">#{p.id}</span>
                    </div>
                    <h3 className="card-name">{p.name}</h3>
                    <p className="card-desc">{p.description}</p>
                    <div className="card-metrics">
                      <div>
                        <span className="metric-label">Price</span>
                        <span className="price-cell">${currency(p.price)}</span>
                      </div>
                      <div>
                        <span className="metric-label">Stock</span>
                        <span className={`qty-badge ${Number(p.quantity) <= 5 ? "qty-low" : ""} ${Number(p.quantity) === 0 ? "qty-out" : ""}`}>
                          {Number(p.quantity) === 0 ? "Out" : p.quantity}
                        </span>
                      </div>
                    </div>
                    <div className="card-actions" onClick={(e) => e.stopPropagation()}>
                      <ProductActions p={p} compact />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="product-table">
                  <thead>
                    <tr>
                      {[["id","ID"],["name","Name"],[null,"Category"],[null,"Description"],["price","Price"],["quantity","Stock"],[null,""]].map(([field, label]) => (
                        <th key={label || "actions"} className={field ? "sortable" : ""} onClick={field ? () => handleSort(field) : undefined}>
                          {label}
                          {field && <span className={`sort-icon ${sortField === field ? "active" : ""}`}>{sortIcon(field)}</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedProducts.map((p) => (
                      <tr key={p.id} className={`${editId === p.id ? "row-active" : ""} row-clickable`} onClick={() => setDetailProduct(p)}>
                        <td><span className="id-pill">#{p.id}</span></td>
                        <td className="name-cell">{p.name}</td>
                        <td><span className="cat-badge">{p.category || "General"}</span></td>
                        <td className="desc-cell" title={p.description}>{p.description}</td>
                        <td className="price-cell">${currency(p.price)}</td>
                        <td>
                          <span className={`qty-badge ${Number(p.quantity) <= 5 ? "qty-low" : ""} ${Number(p.quantity) === 0 ? "qty-out" : ""}`}>{p.quantity}</span>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}><ProductActions p={p} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
