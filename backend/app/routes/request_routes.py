
from pathlib import Path
from uuid import uuid4

from fastapi import (
    APIRouter, Depends, HTTPException,
    UploadFile, File, Form
)
from sqlalchemy.orm import Session, aliased

from app.database import get_db
from app.models import User, ServiceRequest, RequestHistory, Notification
from app.schemas import (
    RequestResponse,
    RequestAssign,
    RequestStatusUpdate,
    RequestDecision,
    RequestHistoryResponse,
    RequestCommentCreate,
    RequestReopen
)
from app.auth import get_current_user, require_roles


router = APIRouter(prefix="/requests", tags=["Requests"])

UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_PRIORITIES = {"Low", "Medium", "High", "Critical"}
MAX_FILE_SIZE = 5 * 1024 * 1024


def add_history(
    db,
    request,
    actor,
    action,
    old_status=None,
    new_status=None,
    comment=None
):
    history = RequestHistory(
        request_id=request.id,
        actor_id=actor.user_id,
        action=action,
        old_status=old_status,
        new_status=new_status,
        comment=comment
    )
    db.add(history)

def add_notification(
    db,
    user_id,
    title,
    message,
    request_id=None
):
    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        request_id=request_id
    )

    db.add(notification)
# EMPLOYEE: CREATE REQUEST

@router.post("/", response_model=RequestResponse, status_code=201)
async def create_request(
    category: str = Form(...),
    priority: str = Form(...),
    description: str = Form(...),
    attachment: UploadFile | None = File(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not category.strip():
        raise HTTPException(400, "Category is required")

    if not description.strip():
        raise HTTPException(400, "Description is required")

    if priority not in ALLOWED_PRIORITIES:
        raise HTTPException(
            400,
            "Priority must be Low, Medium, High or Critical"
        )

    attachment_path = None

    if attachment and attachment.filename:
        content = await attachment.read()

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                400,
                "Attachment must be 5 MB or smaller"
            )

        extension = Path(attachment.filename).suffix.lower()
        saved_name = f"{uuid4().hex}{extension}"

        destination = UPLOAD_DIR / saved_name
        destination.write_bytes(content)

        attachment_path = f"/uploads/{saved_name}"

    request_code = f"REQ-{uuid4().hex[:10].upper()}"

    new_request = ServiceRequest(
        request_code=request_code,
        user_id=current_user.user_id,
        category=category.strip(),
        priority=priority,
        description=description.strip(),
        attachment_path=attachment_path,
        status="Pending"
    )

    db.add(new_request)
    db.flush()

    add_history(
        db,
        new_request,
        current_user,
        "Request created",
        new_status="Pending"
    )

    admins = db.query(User).filter(
        User.role == "Admin"
    ).all()

    for admin in admins:
        add_notification(
            db,
            admin.user_id,
            "New Request Submitted",
            f"{current_user.full_name} submitted a new request ({request_code}).",
            new_request.id
        )

    db.commit()
    db.refresh(new_request)

    return new_request


# EMPLOYEE: VIEW OWN REQUESTS

@router.get("/", response_model=list[RequestResponse])
def get_my_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return (
        db.query(ServiceRequest)
        .filter(ServiceRequest.user_id == current_user.user_id)
        .order_by(ServiceRequest.id.desc())
        .all()
    )


# ADMIN: VIEW ALL REQUESTS

# ADMIN: VIEW ALL REQUESTS

@router.get("/admin/all", response_model=list[RequestResponse])
def get_all_requests(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("Admin"))
):
    StaffUser = aliased(User)

    results = (
        db.query(
            ServiceRequest,
            User.full_name.label("requester_name"),
            StaffUser.full_name.label("staff_name")
        )
        .join(
            User,
            ServiceRequest.user_id == User.user_id
        )
        .outerjoin(
            StaffUser,
            ServiceRequest.assigned_to == StaffUser.user_id
        )
        .order_by(ServiceRequest.id.desc())
        .all()
    )

    return [
        {
            **{
                key: value
                for key, value in request.__dict__.items()
                if not key.startswith("_")
            },
            "requester": requester_name,
            "assigned_staff": staff_name
        }
        for request, requester_name, staff_name in results
    ]
# ADMIN: RESOLUTION TIME AND SLA ANALYTICS

@router.get("/admin/sla-analytics")
def get_sla_analytics(
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("Admin"))
):
    from datetime import datetime, timezone

    sla_targets = {
        "Critical": 4,
        "High": 8,
        "Medium": 24,
        "Low": 48
    }

    requests = db.query(ServiceRequest).all()

    total_resolved = 0
    total_resolution_hours = 0
    sla_met = 0
    sla_breached = 0
    pending_breached = 0

    resolution_records = []

    for request in requests:
        history = (
            db.query(RequestHistory)
            .filter(RequestHistory.request_id == request.id)
            .order_by(RequestHistory.id.asc())
            .all()
        )

        created_entry = next(
            (item for item in history if item.new_status == "Pending"),
            None
        )

        resolved_entry = next(
            (item for item in history if item.new_status == "Resolved"),
            None
        )

        if not created_entry:
            continue

        target_hours = sla_targets.get(request.priority, 24)

        now = datetime.now()

        if created_entry.created_at.tzinfo is not None:
            now = datetime.now(timezone.utc)

        if resolved_entry:
            resolution_hours = (
                resolved_entry.created_at - created_entry.created_at
            ).total_seconds() / 3600

            if resolution_hours < 0:
                continue

            total_resolved += 1
            total_resolution_hours += resolution_hours

            is_sla_met = resolution_hours <= target_hours

            if is_sla_met:
                sla_met += 1
            else:
                sla_breached += 1

            resolution_records.append({
                "request_id": request.id,
                "priority": request.priority,
                "resolution_hours": round(resolution_hours, 2),
                "sla_target_hours": target_hours,
                "sla_status": "Met" if is_sla_met else "Breached"
            })

        elif request.status not in {"Approved", "Rejected"}:
            elapsed_hours = (
                now - created_entry.created_at
            ).total_seconds() / 3600

            if elapsed_hours > target_hours:
                pending_breached += 1

    average_resolution_hours = (
        round(total_resolution_hours / total_resolved, 2)
        if total_resolved else 0
    )

    return {
        "total_resolved": total_resolved,
        "average_resolution_hours": average_resolution_hours,
        "sla_met": sla_met,
        "sla_breached": sla_breached,
        "pending_breached": pending_breached,
        "resolution_records": resolution_records
    }

# SUPPORT STAFF: VIEW ASSIGNED REQUESTS

@router.get("/support/assigned", response_model=list[RequestResponse])
def get_assigned_requests(
    db: Session = Depends(get_db),
    staff: User = Depends(require_roles("Support Staff"))
):
    return (
        db.query(ServiceRequest)
        .filter(ServiceRequest.assigned_to == staff.user_id)
        .order_by(ServiceRequest.id.desc())
        .all()
    )


# ADMIN: ASSIGN REQUEST TO SUPPORT STAFF

@router.post("/{request_id}/assign", response_model=RequestResponse)
def assign_request(
    request_id: int,
    data: RequestAssign,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("Admin"))
):
    request = db.query(ServiceRequest).filter(
        ServiceRequest.id == request_id
    ).first()

    if not request:
        raise HTTPException(404, "Request not found")

    staff = db.query(User).filter(
        User.user_id == data.support_staff_id,
        User.role == "Support Staff"
    ).first()

    if not staff:
        raise HTTPException(
            404,
            "Support Staff account not found"
        )

    
    if request.status in {"Approved", "Rejected", "Resolved"}:
        raise HTTPException(
            400,
            "This request can no longer be assigned"
        )

    old_status = request.status
    request.assigned_to = staff.user_id
    request.status = "Assigned"

    add_history(
        db,
        request,
        admin,
        f"Assigned to {staff.full_name}",
        old_status=old_status,
        new_status="Assigned"
    )

    add_notification(
        db,
        staff.user_id,
        "New Request Assigned",
        f"Request {request.request_code} has been assigned to you.",
        request.id
    )

    db.commit()
    db.refresh(request)

    return request


# SUPPORT STAFF: UPDATE REQUEST PROGRESS

@router.patch("/{request_id}/status", response_model=RequestResponse)
def update_request_status(
    request_id: int,
    data: RequestStatusUpdate,
    db: Session = Depends(get_db),
    staff: User = Depends(require_roles("Support Staff"))
):
    request = db.query(ServiceRequest).filter(
        ServiceRequest.id == request_id
    ).first()

    if not request:
        raise HTTPException(404, "Request not found")

    if request.assigned_to != staff.user_id:
        raise HTTPException(
            403,
            "This request is not assigned to you"
        )

    if request.status not in {"Assigned", "In Progress"}:
        raise HTTPException(
            400,
            "This request cannot be updated in its current status"
        )

    old_status = request.status
    request.status = data.status

    add_history(
        db,
        request,
        staff,
        f"Status changed to {data.status}",
        old_status=old_status,
        new_status=data.status,
        comment=data.comment
    )
    add_notification(
        db,
        request.user_id,
        "Request Status Updated",
        f"Your request {request.request_code} status changed to {data.status}.",
        request.id
    )
    db.commit()
    db.refresh(request)

    return request


# ADMIN: APPROVE OR REJECT REQUEST

@router.patch("/{request_id}/decision", response_model=RequestResponse)
def decide_request(
    request_id: int,
    data: RequestDecision,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles("Admin"))
):
    request = db.query(ServiceRequest).filter(
        ServiceRequest.id == request_id
    ).first()

    if not request:
        raise HTTPException(404, "Request not found")

    if request.status in {"Approved", "Rejected"}:
        raise HTTPException(
            400,
            "A final decision has already been made"
        )

    if data.decision == "Approved" and request.status != "Resolved":
        raise HTTPException(
            400,
            "Only resolved requests can be approved"
        )

    old_status = request.status
    request.status = data.decision

    add_history(
        db,
        request,
        admin,
        f"Request {data.decision.lower()}",
        old_status=old_status,
        new_status=data.decision,
        comment=data.comment
    )
    add_notification(
        db,
        request.user_id,
        f"Request {data.decision}",
        f"Your request {request.request_code} has been {data.decision.lower()}.",
        request.id
    )

    db.commit()
    db.refresh(request)

    return request


# EMPLOYEE / ADMIN / ASSIGNED STAFF: VIEW REQUEST HISTORY

@router.get(
    "/{request_id}/history",
    response_model=list[RequestHistoryResponse]
)
def get_request_history(
    request_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    request = db.query(ServiceRequest).filter(
        ServiceRequest.id == request_id
    ).first()

    if not request:
        raise HTTPException(404, "Request not found")

    is_owner = request.user_id == current_user.user_id
    is_admin = current_user.role == "Admin"
    is_assigned_staff = request.assigned_to == current_user.user_id

    if not (is_owner or is_admin or is_assigned_staff):
        raise HTTPException(
            403,
            "You do not have permission to view this request history"
        )

    history_records = (
        db.query(RequestHistory, User.full_name, User.role)
        .join(User, RequestHistory.actor_id == User.user_id)
        .filter(RequestHistory.request_id == request_id)
        .order_by(RequestHistory.id.asc())
        .all()
    )

    return [
        {
            "id": record.id,
            "request_id": record.request_id,
            "actor_id": record.actor_id,
            "actor_name": actor_name,
            "actor_role": actor_role,
            "action": record.action,
            "old_status": record.old_status,
            "new_status": record.new_status,
            "comment": record.comment,
            "created_at": record.created_at,
        }
        for record, actor_name, actor_role in history_records
    ]
# EMPLOYEE: REOPEN OWN RESOLVED REQUEST

@router.patch("/{request_id}/reopen", response_model=RequestResponse)
def reopen_request(
    request_id: int,
    data: RequestReopen,
    db: Session = Depends(get_db),
    employee: User = Depends(require_roles("Employee"))
):
    request = db.query(ServiceRequest).filter(
        ServiceRequest.id == request_id
    ).first()

    if not request:
        raise HTTPException(404, "Request not found")

    if request.user_id != employee.user_id:
        raise HTTPException(
            403,
            "You can only reopen your own requests"
        )

    if request.status != "Resolved":
        raise HTTPException(
            400,
            "Only resolved requests can be reopened"
        )

    reason = data.reason.strip()

    if not reason:
        raise HTTPException(400, "Reopen reason is required")

    old_status = request.status
    request.status = "Pending"
    

    add_history(
        db,
        request,
        employee,
        "Request reopened",
        old_status=old_status,
        new_status="Pending",
        comment=reason
    )
    admins = db.query(User).filter(
        User.role == "Admin"
    ).all()

    for admin in admins:
        add_notification(
            db,
            admin.user_id,
            "Request Reopened",
            f"{employee.full_name} reopened request {request.request_code}.",
            request.id
        )
    db.commit()
    db.refresh(request)

    return request


# EMPLOYEE / ADMIN / ASSIGNED STAFF: ADD COMMENT

@router.post("/{request_id}/comments")
def add_request_comment(
    request_id: int,
    data: RequestCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    request = db.query(ServiceRequest).filter(
        ServiceRequest.id == request_id
    ).first()

    if not request:
        raise HTTPException(404, "Request not found")

    is_owner = request.user_id == current_user.user_id
    is_admin = current_user.role == "Admin"
    is_assigned_staff = request.assigned_to == current_user.user_id

    if not (is_owner or is_admin or is_assigned_staff):
        raise HTTPException(
            403,
            "You do not have permission to comment on this request"
        )

    comment = data.comment.strip()

    if not comment:
        raise HTTPException(400, "Comment cannot be empty")

    add_history(
        db,
        request,
        current_user,
        "Comment added",
        comment=comment
    )
    recipient_ids = {
        request.user_id,
        request.assigned_to
    }

    admins = db.query(User).filter(
        User.role == "Admin"
    ).all()

    recipient_ids.update(admin.user_id for admin in admins)

    recipient_ids.discard(current_user.user_id)

    for recipient_id in recipient_ids:
        if recipient_id is not None:
            add_notification(
                db,
                recipient_id,
                "New Comment Added",
                f"{current_user.full_name} added a comment on request {request.request_code}.",
                request.id
            )

    db.commit()

    return {"message": "Comment added successfully"}