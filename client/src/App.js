import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { api } from "./api";
function errorMessage(error) {
    return error?.response?.data?.message || "Something went wrong";
}
function getTaskAssigneeLabel(task, orgData, columnId) {
    if (task.assigneeMember) {
        return `${task.assigneeMember.fullName} · ${task.assigneePosition?.name || "Member"}`;
    }
    if (task.assigneeType === "department" && task.assigneeDepartment) {
        const [columnType, memberId] = (columnId || "").split(":");
        if (columnType === "member") {
            const boardMember = getBoardMember(memberId, orgData);
            return `${boardMember?.member.fullName || "Member"} · ${task.assigneeDepartment.name}`;
        }
        const department = orgData?.departments?.find(item => String(item._id) === String(task.assigneeDepartment._id));
        const names = (department?.members || []).map(member => member.fullName).filter(Boolean);
        return `${names.length ? names.join(", ") : "No members assigned"} · ${task.assigneeDepartment.name}`;
    }
    if (task.assigneePosition) {
        const [columnType, memberId] = (columnId || "").split(":");
        if (columnType === "member") {
            const boardMember = getBoardMember(memberId, orgData);
            return `${boardMember?.member.fullName || "Member"} · ${task.assigneePosition.name}`;
        }
        const position = orgData?.positions?.find(item => String(item._id) === String(task.assigneePosition._id));
        const names = (position?.memberIds || []).map(member => member.fullName).filter(Boolean);
        return `${names.length ? names.join(", ") : "No member assigned"} · ${task.assigneePosition.name}`;
    }
    return "Unassigned";
}
function getBoardMember(memberId, orgData) {
    for (const position of orgData?.positions || []) {
        const member = (position.memberIds || []).find(item => String(item._id || item.id) === String(memberId));
        if (member) {
            const department = (orgData?.departments || []).find(item => (item.members || []).some(person => String(person._id || person.id) === String(memberId)));
            return { member, position, department };
        }
    }
    return null;
}
function getBoardColumns(orgData) {
    const columns = [];
    const assignedMemberIds = new Set();
    for (const position of orgData?.positions || []) {
        for (const member of position.memberIds || []) {
            const memberId = String(member._id || member.id);
            if (!memberId || assignedMemberIds.has(memberId)) continue;
            assignedMemberIds.add(memberId);
            columns.push([`member:${memberId}`, `${member.fullName} · ${position.name}`]);
        }
        if (!(position.memberIds || []).length) {
            columns.push([`position:${position._id}`, `Unassigned · ${position.name}`]);
        }
    }
    for (const department of orgData?.departments || []) {
        if (!(department.members || []).length) {
            columns.push([`department:${department._id}`, `Unassigned · ${department.name}`]);
        }
    }
    return columns;
}
function getTasksForBoardColumn(tasks, columnId, orgData) {
    const [type, id] = columnId.split(":");
    if (type === "member") {
        const member = getBoardMember(id, orgData);
        if (!member) return [];
        return tasks.filter(task =>
            (task.assigneeType === "member" && String(task.assigneeMember?._id) === id) ||
            (task.assigneeType === "position" && String(task.assigneePosition?._id) === String(member.position._id)) ||
            (task.assigneeType === "department" && member.department && String(task.assigneeDepartment?._id) === String(member.department._id))
        );
    }
    if (type === "position") return tasks.filter(task => task.assigneeType === "position" && String(task.assigneePosition?._id) === id);
    if (type === "department") return tasks.filter(task => task.assigneeType === "department" && String(task.assigneeDepartment?._id) === id);
    return [];
}
function BoardToolbar({ query, onQueryChange, sortBy, onSortChange, taskCount }) {
    return _jsxs("div", { className: "board-toolbar", children: [
        _jsxs("label", { className: "board-search", children: [
            _jsx("span", { "aria-hidden": "true", children: "⌕" }),
            _jsx("input", { value: query, onChange: event => onQueryChange(event.target.value), placeholder: "Search tasks or people", "aria-label": "Search tasks or people" })
        ] }),
        _jsxs("label", { className: "board-sort-control", children: [
            _jsx("span", { children: "Sort by" }),
            _jsxs("select", { value: sortBy, onChange: event => onSortChange(event.target.value), "aria-label": "Sort tasks", children: [
                _jsx("option", { value: "deadline", children: "Due date" }),
                _jsx("option", { value: "priority", children: "Priority" }),
                _jsx("option", { value: "recent", children: "Recently updated" })
            ] })
        ] }),
        _jsx("span", { className: "board-drag-hint", children: "↔ Drag a card onto a teammate to delegate" }),
        _jsx("span", { className: "board-result-count", children: `${taskCount} ${taskCount === 1 ? "task" : "tasks"}` })
    ] });
}
function AuthPage({ onAuth }) {
    const [mode, setMode] = useState("login");
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            const response = await api.post(`/auth/${mode}`, mode === "register" ? { fullName, email, password } : { email, password });
            onAuth(response.data.user);
        }
        catch (caught) {
            setError(errorMessage(caught));
        }
        finally {
            setBusy(false);
        }
    }
    return (_jsxs("main", { className: "auth-page", children: [_jsxs("section", { className: "auth-brand", children: [_jsx("div", { className: "brand-mark", children: "CF" }), _jsx("h1", { children: "ClubFlow" }), _jsx("p", { children: "Organize People. Delegate Responsibilities. Achieve Together." }), _jsxs("div", { className: "auth-flow", children: [_jsx("span", { children: "Delegate" }), _jsx("b", { children: "\u2192" }), _jsx("span", { children: "Progress" }), _jsx("b", { children: "\u2192" }), _jsx("span", { children: "Review" }), _jsx("b", { children: "\u2192" }), _jsx("span", { children: "Achieve" })] })] }), _jsxs("section", { className: "auth-card", children: [_jsx("h2", { children: mode === "login" ? "Welcome back" : "Create your account" }), _jsx("p", { className: "muted", children: mode === "login" ? "Sign in to your workspace" : "Register to join or create a club" }), _jsxs("form", { onSubmit: submit, children: [mode === "register" && (_jsxs("label", { children: ["Full name", _jsx("input", { value: fullName, onChange: e => setFullName(e.target.value), required: true })] })), _jsxs("label", { children: ["Email address", _jsx("input", { type: "email", value: email, onChange: e => setEmail(e.target.value), required: true })] }), _jsxs("label", { children: ["Password", _jsx("input", { type: "password", value: password, onChange: e => setPassword(e.target.value), required: true, minLength: 8 })] }), error && _jsx("div", { className: "error-message", children: error }), _jsx("button", { className: "primary-button", disabled: busy, children: busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account" })] }), _jsx("button", { className: "link-button", onClick: () => setMode(mode === "login" ? "register" : "login"), children: mode === "login" ? "New to ClubFlow? Create an account" : "Already have an account? Sign in" })] })] }));
}
function Modal({ title, onClose, children }) {
    return (_jsx("div", { className: "modal-backdrop", onMouseDown: onClose, children: _jsxs("section", { className: "modal", onMouseDown: event => event.stopPropagation(), children: [_jsxs("header", { children: [_jsx("h3", { children: title }), _jsx("button", { className: "icon-button", onClick: onClose, "aria-label": "Close", children: "\u00D7" })] }), children] }) }));
}
export default function App() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        api.get("/auth/me").then(response => setUser(response.data.user)).catch(() => setUser(null)).finally(() => setLoading(false));
    }, []);
    async function logout() {
        await api.post("/auth/logout");
        setUser(null);
    }
    if (loading)
        return _jsxs("div", { className: "loading-screen", children: [_jsx("div", { className: "brand-mark", children: "CF" }), _jsx("p", { children: "Loading ClubFlow..." })] });
    if (!user)
        return _jsx(AuthPage, { onAuth: nextUser => api.get("/auth/me").then(response => setUser(response.data.user)).catch(() => setUser(nextUser)) });
    return _jsx(ApplicationShell, { user: user, onLogout: logout });
}
function ApplicationShell({ user, onLogout }) {
    const navigate = useNavigate();
    const [orgData, setOrgData] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const canManageOrganization = !user.organization || user.position?.isAdmin;
    async function refreshOrg() {
        const response = await api.get("/organizations/mine");
        setOrgData(response.data);
    }
    async function refreshNotifications() {
        const response = await api.get("/notifications");
        setNotifications(response.data.notifications);
    }
    useEffect(() => {
        refreshOrg();
        refreshNotifications();
    }, []);
    useEffect(() => {
        const toggleSidebar = () => {
            if (window.innerWidth > 900)
                document.body.classList.toggle("sidebar-collapsed");
        };
        const button = document.querySelector(".menu-button");
        button?.addEventListener("click", toggleSidebar);
        return () => button?.removeEventListener("click", toggleSidebar);
    }, []);
    async function logout() {
        await onLogout();
        navigate("/");
    }
    const navItems = [
        ["Overview", "/", "⌂"],
        ...(canManageOrganization ? [["Organization", "/organization", "◎"]] : []),
        ["Task Board", "/tasks", "▦"],
        ["My Tasks", "/my-tasks", "✓"],
        ["Departments", "/departments", "⌁"],
        ...(canManageOrganization ? [["Members", "/members", "♙"]] : []),
        ["Reports", "/reports", "◫"],
        ["Settings", "/settings", "⚙"]
    ];
    const currentPath = window.location.pathname;
    if (!canManageOrganization && ["/organization", "/members"].includes(currentPath))
        return _jsx(Navigate, { to: "/", replace: true });
    return (_jsxs("div", { className: "app-shell", children: [_jsxs("aside", { className: mobileOpen ? "sidebar open" : "sidebar", children: [_jsxs("div", { className: "sidebar-brand", children: [_jsx("div", { className: "brand-mark", children: "CF" }), _jsx("span", { children: "ClubFlow" })] }), _jsx("nav", { children: navItems.map(([label, path, icon]) => (_jsxs(NavLink, { to: path, onClick: () => setMobileOpen(false), end: path === "/", children: [_jsx("span", { className: "nav-icon", children: icon }), label] }, path))) }), _jsxs("div", { className: "sidebar-user", children: [_jsx("div", { className: "avatar", children: user.fullName?.slice(0, 1).toUpper || "U" }), _jsxs("div", { children: [_jsx("strong", { children: user.fullName }), _jsx("small", { children: user.position?.name || "No position" })] })] })] }), mobileOpen && _jsx("div", { className: "sidebar-scrim", onClick: () => setMobileOpen(false) }), _jsxs("div", { className: "workspace", children: [_jsxs("header", { className: "topbar", children: [_jsx("button", { className: "icon-button menu-button", onClick: () => setMobileOpen(true), children: "\u2630" }), _jsx("div", { className: "org-name", children: orgData?.organization?.name || "Create an organization" }), _jsxs("div", { className: "topbar-actions", children: [_jsxs("label", { className: "search", children: [_jsx("span", { children: "\u2315" }), _jsx("input", { placeholder: "Search tasks..." })] }), _jsxs("div", { className: "notification-wrap", children: [_jsxs("button", { className: "icon-button notification-button", onClick: () => setNotificationsOpen(!notificationsOpen), children: ["\u2662", notifications.some(n => !n.read) && _jsx("b", {})] }), notificationsOpen && (_jsxs("div", { className: "notification-panel", children: [_jsxs("header", { children: [_jsx("strong", { children: "Notifications" }), _jsx("button", { onClick: async () => { await Promise.all(notifications.filter(n => !n.read).map(n => api.patch(`/notifications/${n._id}/read`))); refreshNotifications(); }, children: "Mark all read" })] }), notifications.length === 0 ? _jsx("p", { className: "muted", children: "No notifications yet." }) : notifications.map(n => (_jsxs("button", { className: n.read ? "notification-item" : "notification-item unread", onClick: async () => { await api.patch(`/notifications/${n._id}/read`); refreshNotifications(); }, children: [_jsx("strong", { children: n.title }), _jsx("span", { children: n.message })] }, n._id)))] }))] }), _jsxs("button", { className: "profile-button", onClick: logout, children: [_jsx("span", { className: "avatar small", children: user.fullName?.slice(0, 1).toUpper || "U" }), _jsx("span", { children: "Logout" })] })] })] }), _jsx("main", { className: "main-content", children: _jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(Overview, { orgData: orgData }) }), _jsx(Route, { path: "/organization", element: _jsx(OrganizationPage, { orgData: orgData, onRefresh: refreshOrg }) }), _jsx(Route, { path: "/tasks", element: _jsx(TaskBoard, { orgData: orgData, user: user }) }), _jsx(Route, { path: "/my-tasks", element: _jsx(TaskBoard, { orgData: orgData, user: user, onlyMine: true }) }), _jsx(Route, { path: "/departments", element: _jsx(DepartmentsPage, { orgData: orgData }) }), _jsx(Route, { path: "/members", element: _jsx(MembersPage, { orgData: orgData, onRefresh: refreshOrg }) }), _jsx(Route, { path: "/reports", element: _jsx(ReportsPage, {}) }), _jsx(Route, { path: "/settings", element: _jsx(SettingsPage, { user: user }) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/", replace: true }) })] }) })] })] }));
}
function Overview({ orgData }) {
    const [dashboard, setDashboard] = useState(null);
    useEffect(() => { api.get("/tasks/dashboard").then(r => setDashboard(r.data)).catch(() => setDashboard({ stats: {}, activity: [] })); }, []);
    const stats = dashboard?.stats || {};
    return (_jsxs("div", { children: [_jsx("div", { className: "page-heading", children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "WORKSPACE OVERVIEW" }), _jsx("h1", { children: "Good to have you here" })] }) }), !orgData?.organization ? (_jsxs("div", { className: "empty-state", children: [_jsx("div", { className: "empty-icon", children: "\u25CE" }), _jsx("h2", { children: "Set up your organization" }), _jsx("p", { children: "Create a club to unlock positions, tasks, and team workflows." }), _jsx(NavLink, { className: "primary-link", to: "/organization", children: "Create organization" })] })) : (_jsxs(_Fragment, { children: [_jsxs("section", { className: "stat-grid", children: [_jsx(StatCard, { label: "Total tasks", value: stats.total || 0, tone: "indigo" }), _jsx(StatCard, { label: "Completed", value: stats.completed || 0, tone: "emerald" }), _jsx(StatCard, { label: "Pending reviews", value: stats.pendingReviews || 0, tone: "amber" }), _jsx(StatCard, { label: "Overdue", value: stats.overdue || 0, tone: "rose" })] }), _jsxs("section", { className: "dashboard-grid", children: [_jsxs("article", { className: "panel", children: [_jsx("header", { children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "RECENT ACTIVITY" }), _jsx("h2", { children: "Latest updates" })] }) }), dashboard?.activity?.length ? dashboard.activity.map((item) => (_jsxs("div", { className: "activity-row", children: [_jsx("span", { className: `status-dot ${item.status?.toLowerCase().replaceAll(" ", "-")}` }), _jsxs("div", { children: [_jsx("strong", { children: item.title }), _jsxs("small", { children: [item.status, " \u00B7 ", new Date(item.updatedAt).toLocaleDateString()] })] })] }, item._id))) : _jsx("p", { className: "muted", children: "No recent activity." })] }), _jsxs("article", { className: "panel", children: [_jsx("header", { children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "DEADLINES" }), _jsx("h2", { children: "Upcoming work" })] }) }), _jsx("div", { className: "deadline-list", children: _jsxs("div", { className: "deadline-item", children: [_jsx("strong", { children: "Visit the Task Board" }), _jsx("small", { children: "View assigned deadlines and submissions" })] }) })] })] })] }))] }));
}
function StatCard({ label, value, tone }) {
    return _jsxs("article", { className: `stat-card ${tone}`, children: [_jsx("span", { children: label }), _jsx("strong", { children: value })] });
}
function OrganizationPage({ orgData, onRefresh }) {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [positionName, setPositionName] = useState("");
    const [departmentName, setDepartmentName] = useState("");
    const [message, setMessage] = useState("");
    async function createOrg(event) {
        event.preventDefault();
        try {
            await api.post("/organizations", { name, description });
            setMessage("Organization created");
            await onRefresh();
        }
        catch (error) {
            setMessage(errorMessage(error));
        }
    }
    async function addPosition(event) {
        event.preventDefault();
        try {
            await api.post("/organizations/positions", { name: positionName });
            setPositionName("");
            setMessage("Position created");
            await onRefresh();
        }
        catch (error) {
            setMessage(errorMessage(error));
        }
    }
    async function addDepartment(event) {
        event.preventDefault();
        try {
            await api.post("/organizations/departments", { name: departmentName });
            setDepartmentName("");
            setMessage("Department created");
            await onRefresh();
        }
        catch (error) {
            setMessage(errorMessage(error));
        }
    }
    if (!orgData?.organization)
        return (_jsxs("div", { children: [_jsx("div", { className: "page-heading", children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "ORGANIZATION" }), _jsx("h1", { children: "Create your club" })] }) }), _jsxs("form", { className: "form-panel", onSubmit: createOrg, children: [_jsxs("label", { children: ["Organization name", _jsx("input", { value: name, onChange: e => setName(e.target.value), required: true })] }), _jsxs("label", { children: ["Description", _jsx("textarea", { value: description, onChange: e => setDescription(e.target.value) })] }), message && _jsx("div", { className: "notice", children: message }), _jsx("button", { className: "primary-button", children: "Create organization" })] })] }));
    return (_jsxs("div", { children: [_jsx("div", { className: "page-heading", children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "ORGANIZATION" }), _jsx("h1", { children: orgData.organization.name })] }) }), message && _jsx("div", { className: "notice", children: message }), _jsxs("section", { className: "organization-grid", children: [_jsxs("article", { className: "panel", children: [_jsx("header", { children: _jsx("h2", { children: "Position hierarchy" }) }), _jsx("div", { className: "hierarchy", children: orgData.positions.map((position) => (_jsxs("div", { className: "hierarchy-node", style: { marginLeft: position.parent ? 28 : 0 }, children: [_jsx("span", { className: "node-dot" }), _jsxs("div", { children: [_jsx("strong", { children: position.name }), _jsxs("small", { children: [position.memberIds?.length || 0, " member(s)"] })] })] }, position._id))) }), _jsxs("form", { className: "inline-form", onSubmit: addPosition, children: [_jsx("input", { "aria-label": "Position name", placeholder: "New position name", value: positionName, onChange: e => setPositionName(e.target.value), required: true }), _jsx("button", { className: "secondary-button", children: "Add position" })] })] }), _jsxs("article", { className: "panel", children: [_jsx("header", { children: _jsx("h2", { children: "Departments" }) }), _jsx("div", { className: "department-list", children: orgData.departments.map((department) => _jsxs("div", { className: "department-row", children: [_jsx("span", { className: "department-icon", children: "\u2301" }), _jsxs("div", { children: [_jsx("strong", { children: department.name }), _jsxs("small", { children: [department.members?.length || 0, " members"] })] })] }, department._id)) }), _jsxs("form", { className: "inline-form", onSubmit: addDepartment, children: [_jsx("input", { "aria-label": "Department name", placeholder: "New department name", value: departmentName, onChange: e => setDepartmentName(e.target.value), required: true }), _jsx("button", { className: "secondary-button", children: "Add department" })] })] })] })] }));
}
function MembersPage({ orgData, onRefresh }) {
    const [email, setEmail] = useState("");
    const [position, setPosition] = useState("");
    const [department, setDepartment] = useState("");
    const [message, setMessage] = useState("");
    async function addMember(event) {
        event.preventDefault();
        try {
            await api.post("/organizations/members", { email, position, department: department || undefined });
            setMessage("Member assigned");
            setEmail("");
            await onRefresh();
        }
        catch (error) {
            setMessage(errorMessage(error));
        }
    }
    return (_jsxs("div", { children: [_jsx("div", { className: "page-heading", children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "PEOPLE" }), _jsx("h1", { children: "Members" })] }) }), message && _jsx("div", { className: "notice", children: message }), _jsxs("section", { className: "organization-grid", children: [_jsxs("article", { className: "panel", children: [_jsx("header", { children: _jsx("h2", { children: "Assign registered member" }) }), _jsxs("form", { className: "stack-form", onSubmit: addMember, children: [_jsxs("label", { children: ["Email", _jsx("input", { type: "email", value: email, onChange: e => setEmail(e.target.value), required: true })] }), _jsxs("label", { children: ["Position", _jsxs("select", { value: position, onChange: e => setPosition(e.target.value), required: true, children: [_jsx("option", { value: "", children: "Select position" }), orgData?.positions?.map((p) => _jsx("option", { value: p._id, children: p.name }, p._id))] })] }), _jsxs("label", { children: ["Department (optional)", _jsxs("select", { value: department, onChange: e => setDepartment(e.target.value), children: [_jsx("option", { value: "", children: "No department" }), orgData?.departments?.map((d) => _jsx("option", { value: d._id, children: d.name }, d._id))] })] }), _jsx("button", { className: "primary-button", children: "Assign member" })] })] }), _jsxs("article", { className: "panel", children: [_jsx("header", { children: _jsx("h2", { children: "Organization positions" }) }), orgData?.positions?.map((p) => (_jsxs("div", { className: "member-row", children: [_jsx("span", { className: "avatar", children: p.name.slice(0, 1) }), _jsxs("div", { children: [_jsx("strong", { children: p.name }), _jsx("small", { children: p.memberIds?.length ? p.memberIds.map((m) => m.fullName).join(", ") : "Unassigned" })] })] }, p._id)))] })] })] }));
}
function TaskBoard({ orgData, user, onlyMine = false }) {
    const [tasks, setTasks] = useState([]);
    const [query, setQuery] = useState("");
    const [sortBy, setSortBy] = useState("deadline");
    const [selected, setSelected] = useState(null);
    const [createOpen, setCreateOpen] = useState(false);
    const [message, setMessage] = useState("");
    const [dragged, setDragged] = useState(null);
    const [dragOverColumn, setDragOverColumn] = useState(null);
    async function refreshTasks() {
        const response = await api.get("/tasks");
        let next = response.data.tasks.map((task) => ({
            ...task,
            assigneePosition: task.assigneePosition || (task.assigneeDepartment ? { name: task.assigneeDepartment.name } : null)
        }));
        if (onlyMine)
            next = next.filter((task) => task.assigneeMember?._id === user._id ||
                task.assigneePosition?._id === user.position?._id ||
                task.assigneeDepartment?._id === user.department?._id);
        setTasks(next);
    }
    useEffect(() => { refreshTasks(); }, [onlyMine]);
    async function delegate(taskId, destination) {
        try {
            await api.post(`/tasks/${taskId}/delegate`, destination);
            setMessage("Task delegated successfully");
            await refreshTasks();
        }
        catch (error) {
            setMessage(errorMessage(error));
        }
    }
    function dropDestination(columnId) {
        if (!dragged)
            return;
        const [type, id] = columnId.split(":");
        if (type === "member") {
            const boardMember = getBoardMember(id, orgData);
            if (boardMember)
                delegate(dragged, { assigneeType: "member", assigneeMember: String(boardMember.member._id || boardMember.member.id) });
        }
        else if (type === "position") {
            const position = orgData?.positions?.find((item) => String(item._id) === id);
            if (position)
            delegate(dragged, { assigneeType: "position", assigneePosition: String(position._id) });
        }
        else if (type === "department") {
            const department = orgData?.departments?.find((item) => String(item._id) === id);
            if (department)
                delegate(dragged, { assigneeType: "department", assigneeDepartment: String(department._id) });
        }
        setDragged(null);
    }
    const columns = getBoardColumns(orgData);
    const queryText = query.trim().toLowerCase();
    const priorityRank = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
    const visibleTasks = tasks
        .filter(task => !queryText || `${task.title} ${task.description} ${task.assigneeMember?.fullName || ""} ${task.assigneePosition?.name || ""} ${task.assigneeDepartment?.name || ""}`.toLowerCase().includes(queryText))
        .slice()
        .sort((a, b) => sortBy === "priority"
            ? priorityRank[a.priority] - priorityRank[b.priority]
            : sortBy === "recent"
                ? new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)
                : new Date(a.deadline) - new Date(b.deadline));
    return (_jsxs("div", { children: [_jsxs("div", { className: "page-heading", children: [_jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: onlyMine ? "PERSONAL WORK" : "ORGANIZATION WORK" }), _jsx("h1", { children: onlyMine ? "My Tasks" : "Task Board" })] }), orgData?.organization && _jsx("button", { className: "primary-button", onClick: () => setCreateOpen(true), children: "+ Create task" })] }), _jsx(BoardToolbar, { query, onQueryChange: setQuery, sortBy, onSortChange: setSortBy, taskCount: visibleTasks.length }), message && _jsx("div", { className: "notice", children: message }), !orgData?.organization ? (_jsxs("div", { className: "empty-state", children: [_jsx("h2", { children: "No task workspace yet" }), _jsx("p", { children: "Create an organization first." })] })) : (_jsx("section", { className: "task-board", children: columns.map(([positionId, label]) => (_jsxs("article", { className: dragOverColumn === positionId ? "task-column drop-target" : "task-column", onDragOver: e => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setDragOverColumn(positionId); }, onDrop: () => { setDragOverColumn(null); dropDestination(positionId); }, children: [_jsxs("header", { children: [_jsxs("div", { children: [_jsx("span", { className: "column-dot" }), _jsx("h2", { children: label })] }), _jsx("strong", { children: getTasksForBoardColumn(visibleTasks, positionId, orgData).length })] }), _jsxs("div", { className: "task-list", children: [getTasksForBoardColumn(visibleTasks, positionId, orgData).map(task => (_jsxs("button", { className: dragged === task._id ? "task-card dragging" : "task-card", draggable: true, onDragStart: event => { setDragged(task._id); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", String(task._id)); }, onDragEnd: () => { setDragged(null); setDragOverColumn(null); }, onClick: () => setSelected(task), children: [_jsxs("div", { className: "task-card-top", children: [_jsx("span", { className: `priority ${task.priority.toLowerCase()}`, children: task.priority }), _jsx("span", { children: "\u00B7\u00B7\u00B7" })] }), _jsx("h3", { children: task.title }), _jsx("p", { children: task.description || "No description" }), _jsxs("div", { className: "task-card-meta", children: [_jsxs("span", { children: ["\u25F7 ", new Date(task.deadline).toLocaleDateString()] }), _jsx("span", { children: getTaskAssigneeLabel(task, orgData, positionId) })] })] }, task._id))), getTasksForBoardColumn(visibleTasks, positionId, orgData).length === 0 && _jsx("div", { className: "column-empty", children: "No tasks" })] })] }, positionId))) })), createOpen && _jsx(CreateTaskModal, { orgData: orgData, onClose: () => setCreateOpen(false), onCreated: async () => { setCreateOpen(false); await refreshTasks(); } }), selected && _jsx(TaskDetail, { task: selected, orgData: orgData, onClose: () => setSelected(null), onRefresh: refreshTasks })] }));
}
function CreateTaskModal({ orgData, onClose, onCreated, parent }) {
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [deadline, setDeadline] = useState("");
    const [priority, setPriority] = useState("Medium");
    const [assigneeType, setAssigneeType] = useState("position");
    const [assigneePosition, setAssigneePosition] = useState("");
    const [assigneeDepartment, setAssigneeDepartment] = useState("");
    const [allowSubtasks, setAllowSubtasks] = useState(!parent);
    const [error, setError] = useState("");
    async function submit(event) {
        event.preventDefault();
        try {
            await api.post("/tasks", {
                title, description, deadline, priority, assigneeType,
                assigneePosition: assigneeType === "position" ? assigneePosition : undefined,
                assigneeDepartment: assigneeType === "department" ? assigneeDepartment : undefined,
                allowSubtasks,
                parent: parent?._id
            });
            onCreated();
        }
        catch (caught) {
            setError(errorMessage(caught));
        }
    }
    return (_jsx(Modal, { title: parent ? "Create subtask" : "Create task", onClose: onClose, children: _jsxs("form", { className: "stack-form", onSubmit: submit, children: [_jsxs("label", { children: ["Title", _jsx("input", { value: title, onChange: e => setTitle(e.target.value), required: true })] }), _jsxs("label", { children: ["Description", _jsx("textarea", { value: description, onChange: e => setDescription(e.target.value) })] }), _jsxs("div", { className: "form-row", children: [_jsxs("label", { children: ["Deadline", _jsx("input", { type: "date", value: deadline, onChange: e => setDeadline(e.target.value), required: true })] }), _jsxs("label", { children: ["Priority", _jsxs("select", { value: priority, onChange: e => setPriority(e.target.value), children: [_jsx("option", { children: "Low" }), _jsx("option", { children: "Medium" }), _jsx("option", { children: "High" }), _jsx("option", { children: "Urgent" })] })] })] }), _jsxs("label", { children: ["Assign to", _jsxs("select", { value: assigneeType, onChange: e => setAssigneeType(e.target.value), children: [_jsx("option", { value: "position", children: "Position" }), _jsx("option", { value: "department", children: "Department" })] })] }), assigneeType === "position" && _jsxs("label", { children: ["Position", _jsxs("select", { value: assigneePosition, onChange: e => setAssigneePosition(e.target.value), required: true, children: [_jsx("option", { value: "", children: "Select position" }), orgData.positions?.map((p) => _jsx("option", { value: p._id, children: p.name }, p._id))] })] }), assigneeType === "department" && _jsxs("label", { children: ["Department", _jsxs("select", { value: assigneeDepartment, onChange: e => setAssigneeDepartment(e.target.value), required: true, children: [_jsx("option", { value: "", children: "Select department" }), orgData.departments?.map((d) => _jsx("option", { value: d._id, children: d.name }, d._id))] })] }), !parent && _jsxs("label", { className: "checkbox-label", children: [_jsx("input", { type: "checkbox", checked: allowSubtasks, onChange: e => setAllowSubtasks(e.target.checked) }), " Enable subtask creation"] }), error && _jsx("div", { className: "error-message", children: error }), _jsx("button", { className: "primary-button", children: parent ? "Create subtask" : "Create task" })] }) }));
}
function TaskDetail({ task, orgData, onClose, onRefresh }) {
    const [detail, setDetail] = useState(task);
    const [subtasks, setSubtasks] = useState([]);
    const [createSubtask, setCreateSubtask] = useState(false);
    const [reviewComment, setReviewComment] = useState("");
    const [message, setMessage] = useState("");
    async function refreshDetail() {
        const response = await api.get(`/tasks/${task._id}`);
        setDetail(response.data.task);
        const subtaskResponse = await api.get(`/tasks/${task._id}/subtasks`);
        setSubtasks(subtaskResponse.data.subtasks);
    }
    useEffect(() => { refreshDetail().catch(() => setSubtasks([])); }, [task._id]);
    async function action(path) {
        try {
            await api.post(`/tasks/${task._id}/${path}`, path === "status" ? { status: "In Progress" } : {});
            setMessage(path === "submit" ? "Submitted for review" : "Status updated");
            await refreshDetail();
            await onRefresh();
        }
        catch (error) {
            setMessage(errorMessage(error));
        }
    }
    async function review(decision) {
        try {
            await api.post(`/tasks/${task._id}/review`, { decision, comment: reviewComment });
            setMessage(decision === "Approved" ? "Task approved" : "Revision requested");
            await refreshDetail();
            await onRefresh();
        }
        catch (error) {
            setMessage(errorMessage(error));
        }
    }
    const completedSubtasks = subtasks.filter(s => s.status === "Completed").length;
    const progress = subtasks.length ? Math.round(completedSubtasks / subtasks.length * 100) : 0;
    return (_jsxs(Modal, { title: "Task details", onClose: onClose, children: [_jsxs("div", { className: "task-detail", children: [_jsxs("div", { className: "detail-title", children: [_jsx("span", { className: `priority ${detail.priority?.toLowerCase()}`, children: detail.priority }), _jsx("h2", { children: detail.title })] }), _jsx("p", { children: detail.description || "No description" }), _jsxs("div", { className: "detail-meta", children: [_jsxs("div", { children: [_jsx("span", { children: "Status" }), _jsx("strong", { children: detail.status })] }), _jsxs("div", { children: [_jsx("span", { children: "Deadline" }), _jsx("strong", { children: new Date(detail.deadline).toLocaleDateString() })] }), _jsxs("div", { children: [_jsx("span", { children: "Assignee" }), _jsx("strong", { children: detail.assigneeMember?.fullName || detail.assigneePosition?.name || detail.assigneeDepartment?.name || "Unassigned" })] })] }), subtasks.length > 0 && (_jsxs("section", { className: "subtask-section", children: [_jsxs("header", { children: [_jsxs("div", { children: [_jsx("h3", { children: "Subtasks" }), _jsxs("small", { children: [completedSubtasks, " of ", subtasks.length, " completed"] })] }), _jsxs("strong", { children: [progress, "%"] })] }), _jsx("div", { className: "progress", children: _jsx("span", { style: { width: `${progress}%` } }) }), subtasks.map(subtask => (_jsxs("div", { className: "subtask-row", children: [_jsx("span", { className: subtask.status === "Completed" ? "check done" : "check", children: subtask.status === "Completed" ? "✓" : "" }), _jsxs("div", { children: [_jsx("strong", { children: subtask.title }), _jsxs("small", { children: [subtask.assigneeMember?.fullName || subtask.assigneePosition?.name || subtask.assigneeDepartment?.name, " \u00B7 ", subtask.status] })] }), subtask.status === "Pending" && _jsx("button", { className: "link-button", onClick: async () => { try {
                                            await api.patch(`/tasks/${subtask._id}/status`, { status: "In Progress" });
                                            await refreshDetail();
                                        }
                                        catch (error) {
                                            setMessage(errorMessage(error));
                                        } }, children: "Start" }), ["Pending", "In Progress", "Revision Required"].includes(subtask.status) && _jsx("button", { className: "link-button", onClick: async () => { try {
                                            await api.post(`/tasks/${subtask._id}/submit`);
                                            await refreshDetail();
                                            await onRefresh();
                                        }
                                        catch (error) {
                                            setMessage(errorMessage(error));
                                        } }, children: "Submit" }), subtask.status === "Submitted for Review" && _jsx("button", { className: "link-button", onClick: async () => { try {
                                            await api.post(`/tasks/${subtask._id}/review`, { decision: "Approved", comment: "Approved subtask" });
                                            await refreshDetail();
                                            await onRefresh();
                                        }
                                        catch (error) {
                                            setMessage(errorMessage(error));
                                        } }, children: "Approve" })] }, subtask._id)))] })), _jsxs("section", { className: "history-section", children: [_jsx("h3", { children: "Activity history" }), detail.activity?.map((item, index) => _jsxs("div", { className: "history-row", children: [_jsx("span", {}), _jsxs("div", { children: [_jsx("strong", { children: item.action }), item.details && _jsx("small", { children: item.details })] })] }, index))] }), message && _jsx("div", { className: "notice", children: message }), _jsxs("div", { className: "review-actions", children: [detail.allowSubtasks && _jsx("button", { className: "secondary-button", onClick: () => setCreateSubtask(true), children: "+ Subtask" }), detail.status === "Pending" && _jsx("button", { className: "secondary-button", onClick: () => action("status"), children: "Start work" }), ["Pending", "In Progress", "Revision Required"].includes(detail.status) && _jsx("button", { className: "primary-button", onClick: () => action("submit"), children: "Submit for review" }), detail.status === "Submitted for Review" && (_jsxs(_Fragment, { children: [_jsx("input", { className: "review-comment", placeholder: "Review comment", value: reviewComment, onChange: e => setReviewComment(e.target.value) }), _jsx("button", { className: "danger-button", onClick: () => review("Revision Required"), children: "Request revision" }), _jsx("button", { className: "primary-button", onClick: () => review("Approved"), children: "Approve" })] }))] })] }), createSubtask && _jsx(CreateTaskModal, { orgData: orgData, parent: detail, onClose: () => setCreateSubtask(false), onCreated: async () => { setCreateSubtask(false); await refreshDetail(); } })] }));
}
function DepartmentsPage({ orgData }) {
    return (_jsxs("div", { children: [_jsx("div", { className: "page-heading", children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "WORKSTREAMS" }), _jsx("h1", { children: "Departments" })] }) }), !orgData?.departments?.length ? (_jsxs("div", { className: "empty-state", children: [_jsx("h2", { children: "No departments yet" }), _jsx("p", { children: "Add departments from Organization." })] })) : (_jsx("section", { className: "department-grid", children: orgData.departments.map((department) => (_jsxs("article", { className: "department-card", children: [_jsx("div", { className: "department-icon large", children: "\u2301" }), _jsx("h2", { children: department.name }), _jsxs("p", { children: [department.members?.length || 0, " members"] }), _jsx("div", { className: "avatar-stack", children: department.members?.slice(0, 4).map((member) => _jsx("span", { className: "avatar", children: typeof member === "object" ? member.fullName?.slice(0, 1) : "U" }, member._id || member)) })] }, department._id))) }))] }));
}
function ReportsPage() {
    const [report, setReport] = useState(null);
    useEffect(() => { api.get("/tasks/dashboard").then(response => setReport(response.data)).catch(() => setReport({ stats: {} })); }, []);
    const stats = report?.stats || {};
    const items = [
        ["Total tasks", stats.total || 0],
        ["Completed", stats.completed || 0],
        ["Active", stats.active || 0],
        ["Overdue", stats.overdue || 0],
        ["Pending reviews", stats.pendingReviews || 0]
    ];
    const departmentDistribution = report?.departmentDistribution || [];
    return (_jsxs("div", { children: [_jsx("div", { className: "page-heading", children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "ANALYTICS" }), _jsx("h1", { children: "Reports" })] }) }), _jsxs("section", { className: "report-layout", children: [_jsxs("article", { className: "panel report-chart", children: [_jsx("header", { children: _jsx("h2", { children: "Task status overview" }) }), _jsxs("div", { className: "bar-chart", children: [items.map(([label, value]) => (_jsxs("div", { className: "bar-row", children: [_jsx("span", { children: label }), _jsx("div", { children: _jsx("b", { style: { width: `${Math.min(100, Number(value) * 12)}%` } }) }), _jsx("strong", { children: value })] }, String(label)))), departmentDistribution.map((item) => (_jsxs("div", { className: "bar-row", children: [_jsx("span", { children: item.name }), _jsx("div", { children: _jsx("b", { style: { width: `${Math.min(100, item.count * 20)}%` } }) }), _jsx("strong", { children: item.count })] }, item.name)))] })] }), _jsxs("article", { className: "panel", children: [_jsx("header", { children: _jsx("h2", { children: "Completion summary" }) }), _jsx("div", { className: "completion-ring", style: { "--progress": `${stats.total ? Math.round((stats.completed || 0) / stats.total * 360) : 0}deg` }, children: _jsxs("div", { children: [_jsxs("strong", { children: [stats.total ? Math.round((stats.completed || 0) / stats.total * 100) : 0, "%"] }), _jsx("span", { children: "complete" })] }) })] })] })] }));
}
function SettingsPage({ user }) {
    const [fullName, setFullName] = useState(user.fullName || "");
    const [profilePicture, setProfilePicture] = useState(user.profilePicture || "");
    const [message, setMessage] = useState("");
    async function save(event) {
        event.preventDefault();
        try {
            await api.patch("/auth/profile", { fullName, profilePicture });
            setMessage("Profile updated");
        }
        catch (error) {
            setMessage(errorMessage(error));
        }
    }
    return (_jsxs("div", { children: [_jsx("div", { className: "page-heading", children: _jsxs("div", { children: [_jsx("p", { className: "eyebrow", children: "ACCOUNT" }), _jsx("h1", { children: "Settings" })] }) }), _jsxs("form", { className: "form-panel", onSubmit: save, children: [_jsxs("label", { children: ["Full name", _jsx("input", { value: fullName, onChange: e => setFullName(e.target.value), required: true })] }), _jsxs("label", { children: ["Profile picture URL", _jsx("input", { value: profilePicture, onChange: e => setProfilePicture(e.target.value) })] }), _jsxs("label", { children: ["Email", _jsx("input", { value: user.email || "", disabled: true })] }), message && _jsx("div", { className: "notice", children: message }), _jsx("button", { className: "primary-button", children: "Save changes" })] })] }));
}
