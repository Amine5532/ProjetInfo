import React from "react";

export default function WorkspaceHeader({ pages, page, navigate, children }) {
  return <header><div className="shell">
    <a href="#home" className="brand" onClick={event => {
      event.preventDefault();
      navigate("home");
    }}><span>✳</span> AMALY <small>أملي</small></a>
    <nav aria-label="Navigation principale">{pages.map(([id, label]) => {
      const active = page === id || page === "books" && id === "library";
      return <button key={id} data-page={id} className={active ? "active" : ""}
        aria-current={active ? "page" : undefined} onClick={() => navigate(id)}>{label}</button>;
    })}</nav>
    {children}
  </div></header>;
}
