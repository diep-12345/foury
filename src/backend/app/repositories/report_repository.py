from sqlalchemy import text
from sqlalchemy.orm import Session

TOP_PRODUCTS_QUERY = text("""
WITH sales AS (
    SELECT
        category_id,
        category_name,
        product_id,
        product_name,
        thumbnail_url,
        SUM(net_quantity) AS total_sold,
        SUM(gross_revenue) AS gross_revenue,
        SUM(discount_amount) AS total_discount,
        SUM(net_revenue) AS net_revenue
    FROM v_order_item_sales
    WHERE category_id IS NOT NULL
      AND product_id IS NOT NULL
      AND net_quantity > 0
      AND (
          CAST(:start_date AS date) IS NULL
          OR delivered_at >= (
              CAST(:start_date AS date)::timestamp
              AT TIME ZONE 'Asia/Ho_Chi_Minh'
          )
      )
      AND (
          CAST(:end_date AS date) IS NULL
          OR delivered_at < (
              (CAST(:end_date AS date) + 1)::timestamp
              AT TIME ZONE 'Asia/Ho_Chi_Minh'
          )
      )
    GROUP BY
        category_id,
        category_name,
        product_id,
        product_name,
        thumbnail_url
),
ranked AS (
    SELECT
        sales.*,
        DENSE_RANK() OVER (
            PARTITION BY category_id
            ORDER BY total_sold DESC, net_revenue DESC
        ) AS rank_in_category
    FROM sales
)
SELECT
    category_id,
    category_name,
    product_id,
    product_name,
    thumbnail_url,
    total_sold,
    gross_revenue,
    total_discount,
    net_revenue,
    rank_in_category
FROM ranked
WHERE rank_in_category <= :top
ORDER BY category_id, rank_in_category, product_id
""")

REVENUE_BY_DAY_QUERY = text("""
WITH delivered AS (
    SELECT
        order_id,
        MIN(created_at) AS delivered_at
    FROM order_status_history
    WHERE new_status = 'delivered'
    GROUP BY order_id
),
refunded AS (
    SELECT
        rr.order_id,
        SUM(rf.amount) AS refunded_amount
    FROM refunds rf
    JOIN return_requests rr ON rr.return_id = rf.return_id
    GROUP BY rr.order_id
),
daily AS (
    SELECT
        DATE(d.delivered_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS order_date,
        COUNT(*) AS total_orders,
        SUM(GREATEST(o.total_amount - COALESCE(r.refunded_amount, 0), 0)) AS daily_amount
    FROM orders o
    JOIN delivered d ON d.order_id = o.order_id
    LEFT JOIN refunded r ON r.order_id = o.order_id
    WHERE (
        CAST(:start_date AS date) IS NULL
        OR d.delivered_at >= (
            CAST(:start_date AS date)::timestamp
            AT TIME ZONE 'Asia/Ho_Chi_Minh'
        )
    )
      AND (
        CAST(:end_date AS date) IS NULL
        OR d.delivered_at < (
            (CAST(:end_date AS date) + 1)::timestamp
            AT TIME ZONE 'Asia/Ho_Chi_Minh'
        )
    )
    GROUP BY 1
)
SELECT
    order_date,
    total_orders,
    daily_amount,
    SUM(daily_amount) OVER (ORDER BY order_date) AS cumulative_revenue
FROM daily
ORDER BY order_date
""")


def fetch_all(db: Session, query, **params) -> list[dict]:
    return [dict(row) for row in db.execute(query, params).mappings()]


def get_top_products_by_category(
    db: Session,
    top: int,
    start_date=None,
    end_date=None,
) -> list[dict]:
    return fetch_all(
        db,
        TOP_PRODUCTS_QUERY,
        top=top,
        start_date=start_date,
        end_date=end_date,
    )


def get_daily_revenue(db: Session, start_date=None, end_date=None) -> list[dict]:
    return fetch_all(
        db,
        REVENUE_BY_DAY_QUERY,
        start_date=start_date,
        end_date=end_date,
    )
