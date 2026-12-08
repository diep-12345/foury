import React from 'react'
export default function BackendNotice({ title, message }) {
  return <section className="admin-data-page"><div className="page-heading"><div><h2>{title}</h2><p>Chức năng đang chờ API quản trị tương ứng.</p></div></div><div className="admin-alert">{message}</div></section>
}
