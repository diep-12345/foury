"""Sinh dữ liệu cho: blogs, blog_comments (kèm reply parent_id), blog_likes, chat_sessions, chat_messages."""
import os
import sys
import random
from datetime import datetime, timedelta, timezone

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_DIR = os.path.abspath(os.path.join(CURRENT_DIR, "..", ".."))
if DATABASE_DIR not in sys.path:
    sys.path.insert(0, DATABASE_DIR)

from db_connect import get_connection
from utils import batch_insert, batch_insert_returning, random_datetime, random_after

BLOG_TEMPLATES = [
    (
        "5 công thức phối đồ công sở thanh lịch nhưng vẫn trẻ trung cả tuần",
        "Thời trang công sở không nhất thiết phải gò bó với những bộ vest cứng nhắc. "
        "Bạn có thể kết hợp áo sơ mi lụa hoặc áo kiểu cổ nơ cùng quần âu ống suông cạp cao để tạo hiệu ứng kéo dài đôi chân. "
        "Vào những ngày cuối tuần, chỉ cần thay bằng chân váy chữ A dáng midi và một đôi giày slingback mũi nhọn là bạn đã có ngay diện mạo tinh tế, nhẹ nhàng mà vẫn giữ trọn sự chuyên nghiệp.",
    ),
    (
        "Bí quyết chọn size quần áo online chuẩn xác 99% không cần thử",
        "Mua sắm thời trang trực tuyến giúp tiết kiệm rất nhiều thời gian, nhưng nỗi lo lớn nhất vẫn là chọn nhầm size. "
        "Trước khi chốt đơn, hãy đo 3 thông số cơ bản: vòng ngực, vòng eo trên rốn 2cm và chiều dài sản phẩm thay vì chỉ nhìn vào cân nặng. "
        "Với các thiết kế chất liệu không co giãn như đũi, linen hoặc denim đứng form, bạn nên ưu tiên nhỉnh hơn 1 size nếu thích cảm giác thoải mái.",
    ),
    (
        "Cách bảo quản vải Linen và Cotton để giữ form và bền màu như mới",
        "Linen và Cotton 100% là hai chất liệu được yêu thích nhất nhờ khả năng thoáng khí tự nhiên. "
        "Tuy nhiên, nếu giặt máy ở chế độ vắt mạnh hoặc phơi trực tiếp dưới nắng gắt, sợi vải rất dễ bị co rút và bạc màu. "
        "Hãy lộn trái trang phục trước khi giặt, ưu tiên nước lạnh dưới 30 độ C và phơi ở nơi thoáng gió, có bóng râm để trang phục luôn giữ được độ mềm mại tự nhiên.",
    ),
    (
        "Gợi ý phối đồ dạo phố cuối tuần với chân váy chữ A và áo thun basic",
        "Một chiếc áo thun cotton dáng ôm vừa vặn phối cùng chân váy chữ A là công thức kinh điển chưa bao giờ lỗi mốt. "
        "Để tổng thể bớt đơn điệu, bạn có thể sơ vin gọn gàng, thêm một chiếc thắt lưng bản nhỏ và túi đeo vai tối giản. "
        "Set đồ này phù hợp với hầu hết mọi dáng người và cực kỳ linh hoạt từ quán cà phê sáng đến buổi hẹn tối.",
    ),
    (
        "Xu hướng bảng màu trung tính (Minimalist) lên ngôi trong tủ đồ hiện đại",
        "Các gam màu trung tính như trắng kem, be sữa, xám tro và đen tuyền luôn mang lại cảm giác sang trọng và dễ phối đồ nhất. "
        "Chỉ với 6 đến 8 món đồ cơ bản thuộc nhóm màu này, bạn có thể xoay vòng thành hơn 15 bản phối khác nhau mà không sợ lệch tông. "
        "Đầu tư vào chất liệu tốt và đường cắt may chuẩn xác chính là chìa khóa của phong cách tối giản bền vững.",
    ),
    (
        "Chọn đầm liền tôn dáng cho từng vóc dáng cơ thể",
        "Mỗi dáng người đều có những điểm nhấn riêng cần được tôn vinh đúng cách. "
        "Nếu bạn có dáng quả lê, những mẫu đầm chiết eo nhẹ kết hợp phần tùng xòe chữ A sẽ giúp cân đối tỉ lệ cơ thể hoàn hảo. "
        "Trong khi đó, thiết kế đầm cổ V hoặc cổ vuông tinh tế sẽ giúp phần thân trên trông thanh thoát và nhẹ nhàng hơn hẳn.",
    ),
]

ROOT_COMMENTS = [
    "Bài viết hữu ích quá, mình áp dụng cách chọn size này đặt đơn vừa rồi mặc vừa in luôn!",
    "Mình rất thích phong cách phối đồ tối giản màu trung tính như gợi ý của shop.",
    "Shop lên thêm nhiều bài hướng dẫn phối đồ với chân váy dáng dài đi ạ.",
    "Chuẩn luôn, vải linen giặt nước lạnh với phơi râm giữ form bền hơn hẳn.",
    "Cảm ơn chia sẻ của shop, đọc xong biết ngay mình nên chọn size M hay L.",
    "Công thức áo sơ mi + quần ống suông đúng chân ái đi làm mỗi sáng của mình.",
]

REPLY_COMMENTS = [
    "Cảm ơn bạn đã ủng hộ! Tuần tới tụi mình sẽ lên thêm series phối đồ đi chơi cuối tuần nhé.",
    "Mình cũng hay áp dụng mẹo này, từ hồi đo theo số đo vòng eo ít khi phải đổi size hẳn.",
    "Bạn thử tham khảo thêm mẫu quần ống suông mới về bên mục Quần của shop nha, phối hợp lắm đó!",
    "Đồng ý với bạn luôn, mặc vừa thoải mái mà lên ảnh lại rất tôn dáng.",
]

CHAT_SCENARIOS = [
    [
        ("user", "Shop ơi tư vấn giúp mình chọn size áo sơ mi với ạ, mình cao 1m60 nặng 49kg."),
        ("bot", "Chào bạn! Với chiều cao 1m60 và cân nặng 49kg, bạn mặc size S sẽ vừa vặn tôn dáng, hoặc chọn size M nếu thích form rộng thoải mái nhé."),
        ("user", "Mình thích mặc hơi suông nhẹ để sơ vin thì lấy size M ổn không shop?"),
        ("bot", "Dạ hoàn toàn phù hợp ạ! Size M có độ dài và độ rộng thân áo rất đẹp để sơ vin cùng quần âu hoặc chân váy. Bạn có thể thêm vào giỏ và đặt đơn ngay trên web nhé."),
    ],
    [
        ("user", "Đơn hàng của mình đặt hôm qua thì khoảng bao lâu nhận được vậy ạ?"),
        ("bot", "Chào bạn! Đơn hàng nội thành Hà Nội/TP.HCM thường giao trong 1-2 ngày, các tỉnh thành khác từ 2-4 ngày làm việc kể từ khi xác nhận đơn ạ."),
        ("user", "Shop có hỗ trợ đổi size nếu mặc không vừa không?"),
        ("bot", "Dạ có ạ! Shop hỗ trợ đổi size hoặc hoàn hàng trong vòng 7 ngày kể từ khi nhận hàng với sản phẩm còn nguyên tem mác và chưa qua sử dụng."),
    ],
    [
        ("user", "Shop có miễn phí vận chuyển không ạ?"),
        ("bot", "Chào bạn! Hiện tại hệ thống tự động miễn phí vận chuyển toàn quốc cho tất cả đơn hàng có giá trị từ 300.000đ trở lên ạ."),
        ("user", "Ok cảm ơn shop nhiều nha!"),
        ("bot", "Rất vui được hỗ trợ bạn! Nếu cần tư vấn thêm về mẫu mã hay chất liệu, bạn cứ nhắn cho mình bất cứ lúc nào nhé."),
    ],
    [
        ("user", "Mẫu đầm midi bên mình có lớp lót bên trong không shop?"),
        ("bot", "Chào bạn! Các mẫu đầm dáng dài bên shop đều được may kèm lớp lót lụa mềm mịn bên trong để đảm bảo kín đáo và thấm hút tốt khi mặc ạ."),
    ],
]


def gen_blogs_chat(
    cur,
    user_ids: list[int] | None = None,
    admin_ids: list[int] | None = None,
    num_blogs: int = 8,
    num_chat_sessions: int = 15,
) -> dict:
    cur.execute("SELECT user_id, role, is_active, created_at FROM users")
    all_users = cur.fetchall()
    user_created_map = {uid: created_at for uid, _, _, created_at in all_users}

    if user_ids is None:
        user_ids = [uid for uid, role, active, _ in all_users if role == "user" and active]
    if admin_ids is None:
        admin_ids = [uid for uid, role, active, _ in all_users if role == "admin" and active]
        
    all_account_ids = (admin_ids or []) + (user_ids or [])
    if not all_account_ids:
        raise ValueError("Không có user nào trong bảng users. Hãy chạy seed_users trước.")

    author_pool = admin_ids if admin_ids else all_account_ids
    now_utc = datetime.now(timezone.utc)

# Bài viết blog (blogs)
    blogs_rows = []
    blog_created_times = []
    for i in range(num_blogs):
        base_title, base_content = BLOG_TEMPLATES[i % len(BLOG_TEMPLATES)]
        title = base_title if i < len(BLOG_TEMPLATES) else f"{base_title} (Phần {i // len(BLOG_TEMPLATES) + 1})"
        author_id = random.choice(author_pool)
        status = "hidden" if (i > 0 and random.random() < 0.08) else "published"
        created_at = random_datetime(days_back=150)
        
        a_created = user_created_map.get(author_id)
        if a_created and created_at <= a_created:
            created_at = random_after(a_created, min_hours=1, max_hours=72)

        blogs_rows.append((
            author_id,
            title,
            base_content,
            f"https://picsum.photos/seed/blog_fashion_{i + 1}/800/450",
            status,
            created_at,
        ))
        blog_created_times.append(created_at)

    inserted_blog_ids = []
    if blogs_rows:
        sql_blogs = """
            INSERT INTO blogs (user_id, title, content, thumbnail_url, status, created_at)
            VALUES %s
            RETURNING blog_id
        """
        inserted_blog_ids = [r[0] for r in batch_insert_returning(cur, sql_blogs, blogs_rows, batch_size=1000)]

# Bình luận blog (blog_comments) và trả lời (parent_id)
    root_comment_rows = []
    root_comment_meta = []  # (blog_id, created_at)

    for blog_id, b_created in zip(inserted_blog_ids, blog_created_times):
        n_comments = random.randint(2, 6)
        for _ in range(n_comments):
            commenter_id = random.choice(all_account_ids)
            base_c_time = max(b_created, user_created_map[commenter_id])
            c_time = random_after(base_c_time, min_hours=1, max_hours=240)
            c_status = "hidden" if random.random() < 0.08 else "visible"
            root_comment_rows.append((
                blog_id,
                commenter_id,
                None,
                random.choice(ROOT_COMMENTS),
                c_status,
                c_time,
            ))
            root_comment_meta.append((blog_id, c_time))

    inserted_root_ids = []
    if root_comment_rows:
        sql_comments = """
            INSERT INTO blog_comments (blog_id, user_id, parent_id, content, status, created_at)
            VALUES %s
            RETURNING comment_id
        """
        inserted_root_ids = [r[0] for r in batch_insert_returning(cur, sql_comments, root_comment_rows)]

    # Tạo bình luận trả lời (parent_id trỏ về comment_id gốc)
    reply_rows = []
    for root_id, (blog_id, root_time) in zip(inserted_root_ids, root_comment_meta):
        if random.random() < 0.45:
            replier_id = random.choice(author_pool) if random.random() < 0.7 else random.choice(all_account_ids)
            base_r_time = max(root_time, user_created_map[replier_id])
            r_time = random_after(base_r_time, min_hours=1, max_hours=48)
            reply_rows.append((
                blog_id,
                replier_id,
                root_id,
                random.choice(REPLY_COMMENTS),
                "visible",
                r_time,
            ))

    if reply_rows:
        batch_insert(
            cur,
            "INSERT INTO blog_comments (blog_id, user_id, parent_id, content, status, created_at) VALUES %s",
            reply_rows,
            batch_size=2000,
        )

# Bình luận yêu thích (blog_likes)
    likes_rows = []
    max_likers = len(all_account_ids)
    for blog_id in inserted_blog_ids:
        n_likes = random.randint(0, min(25, max_likers))
        if n_likes > 0:
            likers = random.sample(all_account_ids, n_likes)
            for uid in likers:
                likes_rows.append((blog_id, uid))

    if likes_rows:
        batch_insert(
            cur,
            "INSERT INTO blog_likes (blog_id, user_id) VALUES %s",
            likes_rows,
            batch_size=2000,
        )

# Chat sessions (chat_sessions) và tin nhắn (chat_messages)
    sessions_rows = []
    selected_scripts = []
    for _ in range(num_chat_sessions):
        # 85% user đã đăng nhập, 15% khách vãng lai (user_id IS NULL)
        uid = random.choice(user_ids) if (user_ids and random.random() < 0.85) else None
        started_at = random_datetime(days_back=60)
        if uid is not None:
            u_created = user_created_map.get(uid)
            if u_created and started_at <= u_created:
                started_at = random_after(u_created, min_hours=1, max_hours=24)
        script = random.choice(CHAT_SCENARIOS)
        first_user_msg = script[0][1]
        title = first_user_msg[:77] + "..." if len(first_user_msg) > 80 else first_user_msg

        sessions_rows.append((uid, title, started_at))
        selected_scripts.append((script, started_at))

    inserted_session_ids = []
    if sessions_rows:
        sql_sessions = """
            INSERT INTO chat_sessions (user_id, title, started_at)
            VALUES %s
            RETURNING session_id
        """
        inserted_session_ids = [r[0] for r in batch_insert_returning(cur, sql_sessions, sessions_rows)]

    messages_rows = []
    for sess_id, (script, s_start) in zip(inserted_session_ids, selected_scripts):
        curr_time = s_start
        for role, text in script:
            curr_time = min(
                curr_time + timedelta(seconds=random.randint(3, 40)),
                now_utc - timedelta(seconds=5),
            )
            messages_rows.append((sess_id, role, text, curr_time))
            
    if messages_rows:
        batch_insert(
            cur,
            "INSERT INTO chat_messages (session_id, role, content, created_at) VALUES %s",
            messages_rows,
            batch_size=2000,
        )

    total_comments = len(inserted_root_ids) + len(reply_rows)
    print(
        f"Đã tạo {len(inserted_blog_ids)} blogs, "
        f"{total_comments} blog_comments, {len(likes_rows)} blog_likes, "
        f"{len(inserted_session_ids)} chat_sessions, {len(messages_rows)} chat_messages."
    )

    return {
        "blog_ids": inserted_blog_ids,
        "session_ids": inserted_session_ids,
    }


if __name__ == "__main__":
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            gen_blogs_chat(cur)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()