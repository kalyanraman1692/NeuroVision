"""
Creates the admin user: admin@neurovision.com / adminpassword
Run from project root: venv\Scripts\python.exe create_admin.py
"""
import asyncio
import backend.main  # registers all models
from backend.database import AsyncSessionLocal
from backend.models.user import User, UserRole
from backend.models.clinic import Clinic
from backend.core.security import get_password_hash
from sqlalchemy.future import select


async def main():
    async with AsyncSessionLocal() as session:
        # Ensure a clinic exists
        result = await session.execute(select(Clinic).limit(1))
        clinic = result.scalars().first()
        if not clinic:
            clinic = Clinic(name="Default Clinic")
            session.add(clinic)
            await session.flush()
            print("Created default clinic")

        # Check if admin already exists
        result = await session.execute(
            select(User).where(User.email == "admin@neurovision.com")
        )
        existing = result.scalars().first()
        if existing:
            print(f"Admin user already exists: {existing.email} (role: {existing.role})")
            # Make sure they're an admin role
            existing.role = UserRole.admin
            existing.password_hash = get_password_hash("adminpassword")
            await session.commit()
            print("Reset admin password to 'adminpassword' and role to admin")
        else:
            admin = User(
                name="Admin",
                email="admin@neurovision.com",
                password_hash=get_password_hash("adminpassword"),
                clinic_id=clinic.id,
                role=UserRole.admin,
            )
            session.add(admin)
            await session.commit()
            print("Created admin user: admin@neurovision.com / adminpassword")


if __name__ == "__main__":
    asyncio.run(main())
