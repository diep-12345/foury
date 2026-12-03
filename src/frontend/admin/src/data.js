
export const initialProducts = [
  {
    id: "SP001",
    name: "Váy hoa nhí dáng dài",
    category: "Váy",
    price: 450000,
    stock: 12,
    status: "Đang bán",
  },
  {
    id: "SP002",
    name: "Áo blouse cổ nơ",
    category: "Áo",
    price: 320000,
    stock: 8,
    status: "Đang bán",
  },
  {
    id: "SP003",
    name: "Quần ống rộng basic",
    category: "Quần",
    price: 390000,
    stock: 3,
    status: "Đang bán",
  },
  {
    id: "SP004",
    name: "Chân váy chữ A",
    category: "Váy",
    price: 350000,
    stock: 15,
    status: "Đang bán",
  },
  {
    id: "SP005",
    name: "Áo cardigan len mỏng",
    category: "Áo",
    price: 520000,
    stock: 5,
    status: "Đang bán",
  },
  {
    id: "SP006",
    name: "Túi xách mini thanh lịch",
    category: "Phụ kiện",
    price: 490000,
    stock: 0,
    status: "Hết hàng",
  },
  {
    id: "SP007",
    name: "Áo thun cotton",
    category: "Áo",
    price: 250000,
    stock: 20,
    status: "Đang bán",
  },
  {
    id: "SP008",
    name: "Quần jeans ống đứng",
    category: "Quần",
    price: 580000,
    stock: 2,
    status: "Đang bán",
  },
];

export const initialOrders = [
  {
    id: "DH001",
    customer: "Nguyễn Minh Anh",
    date: "2026-11-28",
    total: 770000,
    status: "Đã giao",
  },
  {
    id: "DH002",
    customer: "Trần Thu Hà",
    date: "2026-11-27",
    total: 520000,
    status: "Đang xử lý",
  },
  {
    id: "DH003",
    customer: "Lê Ngọc Mai",
    date: "2026-11-26",
    total: 840000,
    status: "Đã giao",
  },
  {
    id: "DH004",
    customer: "Phạm Khánh Linh",
    date: "2026-11-25",
    total: 350000,
    status: "Đã hủy",
  },
];

export function formatCurrency(value) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}
