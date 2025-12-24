const API_URL = 'http://localhost:3000/todos';

const el = {
    formContainer: document.getElementById('task-form'),
    form: document.getElementById('todo-form'),
    formTitle: document.getElementById('form-title'),
    idInput: document.getElementById('task-id'),
    title: document.getElementById('task-title'),
    desc: document.getElementById('task-desc'),
    category: document.getElementById('task-category'),
    dueDate: document.getElementById('task-date'),
    addBtn: document.getElementById('add-task-btn'),
    cancelBtn: document.getElementById('cancel-btn'),
    search: document.getElementById('search'),
    categoryFilter: document.getElementById('category-filter'),
    sort: document.getElementById('sort'),
    themeBtn: document.getElementById('theme-toggle'),
    taskList: document.getElementById('tasks-list'),
    loading: document.getElementById('loading'),
    noTasks: document.getElementById('no-tasks')
};

let todos = [];
let editingId = null;

document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    loadTodos();
    bindEvents();
});

function loadTheme() {
    const theme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    updateThemeIcon(next);
}

function updateThemeIcon(theme) {
    el.themeBtn.innerHTML = `<i class="fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}"></i>`;
}

function bindEvents() {
    el.addBtn.addEventListener('click', showAddForm);
    el.cancelBtn.addEventListener('click', hideForm);
    el.form.addEventListener('submit', handleSubmit);
    el.themeBtn.addEventListener('click', toggleTheme);
    el.search.addEventListener('input', debounce(loadTodos, 300));
    el.categoryFilter.addEventListener('change', loadTodos);
    el.sort.addEventListener('change', loadTodos);
}

async function api(url, options={}) {
    try {
        const res = await fetch(url, { headers: {'Content-Type': 'application/json'}, ...options });
        if (!res.ok) throw new Error(res.statusText);
        return options.method === 'DELETE' ? null : await res.json();
    } catch {
        showNotification('Network error. Check if JSON Server is running.', 'error');
        throw new Error();
    }
}

async function loadTodos() {
    showLoading(true);
    let params = new URLSearchParams();
    if (el.categoryFilter.value) params.append('category', el.categoryFilter.value);
    if (el.sort.value) {
        const [field, order] = el.sort.value.split('_');
        params.append('_sort', field);
        params.append('_order', order);
    }
    const url = params.toString() ? `${API_URL}?${params}` : API_URL;
    try {
        todos = await api(url);
        renderTodos();
    } catch { 
        el.taskList.innerHTML = '';
        el.noTasks.style.display = 'block';
    } finally {
        showLoading(false);
    }
}

async function saveTodo(data) {
    try {
        if (editingId) {
            await api(`${API_URL}/${editingId}`, { method: 'PATCH', body: JSON.stringify(data) });
            showNotification('Task updated!', 'success');
        } else {
            await api(API_URL, { method: 'POST', body: JSON.stringify({...data, completed:false, createdAt:new Date().toISOString()}) });
            showNotification('Task added!', 'success');
        }
        hideForm();
        loadTodos();
    } catch {
        showNotification('Failed to save task', 'error');
    }
}

async function deleteTodo(id, title) {
    if (!confirm(`Delete "${title}"?`)) return;
    try {
        await api(`${API_URL}/${id}`, { method:'DELETE' });
        showNotification('Task deleted', 'success');
        loadTodos();
    } catch { showNotification('Failed to delete', 'error'); }
}

async function toggleComplete(id, completed) {
    try {
        await api(`${API_URL}/${id}`, { method:'PATCH', body: JSON.stringify({completed:!completed}) });
        loadTodos();
        showNotification(!completed ? 'Task completed!' : 'Task incomplete', 'success');
    } catch { showNotification('Failed to update', 'error'); }
}

function showAddForm() {
    editingId = null;
    el.formTitle.textContent = 'Add New Task';
    el.form.reset();
    el.formContainer.classList.remove('hidden');
    el.title.focus();
}

function showEditForm(todo) {
    editingId = todo.id;
    el.formTitle.textContent = 'Edit Task';
    el.idInput.value = todo.id;
    el.title.value = todo.title;
    el.desc.value = todo.description || '';
    el.category.value = todo.category;
    el.dueDate.value = todo.dueDate || '';
    el.formContainer.classList.remove('hidden');
    el.title.focus();
}

function hideForm() {
    editingId = null;
    el.formContainer.classList.add('hidden');
    el.form.reset();
}

function handleSubmit(e) {
    e.preventDefault();
    const data = {
        title: el.title.value.trim(),
        description: el.desc.value.trim(),
        category: el.category.value,
        dueDate: el.dueDate.value || null
    };
    if (!data.title) return showNotification('Enter a task title', 'error');
    saveTodo(data);
}

function renderTodos() {
    const searchTerm = el.search.value.trim().toLowerCase();
    let filtered = todos;

    if (searchTerm) {
        filtered = todos.filter(t => {
            const title = (t.title || '').toLowerCase();
            const desc = (t.description || '').toLowerCase();
            const category = (t.category || '').toLowerCase();
            return title.includes(searchTerm) || desc.includes(searchTerm) || category.includes(searchTerm);
        });
    }

    if (!filtered.length) {
        el.taskList.innerHTML = '';
        el.noTasks.style.display = 'block';
        return;
    }
    el.noTasks.style.display = 'none';
    el.taskList.innerHTML = filtered.map(todo => {
        const due = todo.dueDate ? new Date(todo.dueDate).toLocaleDateString() : '';
        return `
            <div class="task-card ${todo.completed ? 'completed' : ''}">
                <h3>${escapeHtml(todo.title)}</h3>
                ${todo.description ? `<p>${escapeHtml(todo.description)}</p>` : ''}
                <div>
                    <span class="category-${todo.category}">${capitalize(todo.category)}</span>
                    ${due ? `<span>${due}</span>` : ''}
                    <input type="checkbox" ${todo.completed ? 'checked' : ''} onchange="toggleComplete(${todo.id}, ${todo.completed})">
                    <button onclick='showEditForm(${JSON.stringify(todo).replace(/"/g,'&quot;')})'>Edit</button>
                    <button onclick='deleteTodo(${todo.id},"${escapeHtml(todo.title)}")'>Delete</button>
                </div>
            </div>
        `;
    }).join('');
}

function showLoading(show) { el.loading.style.display = show ? 'block' : 'none'; }

function showNotification(msg, type='info') {
    const n = document.createElement('div');
    n.className = `notification ${type}`;
    n.textContent = msg;
    document.body.appendChild(n);
    setTimeout(()=>n.remove(), 3000);
}

function debounce(f, t){let id; return (...args)=>{clearTimeout(id); id=setTimeout(()=>f(...args), t);};}
function escapeHtml(str){return str.replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));}
function capitalize(s){return s.charAt(0).toUpperCase() + s.slice(1);}

window.showEditForm = showEditForm;
window.deleteTodo = deleteTodo;
window.toggleComplete = toggleComplete;
