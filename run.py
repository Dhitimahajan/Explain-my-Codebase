"""Local launcher. Run from the project root with the virtual environment."""
import sys
from pathlib import Path
BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR / 'backend'))

def main():
    try:
        import uvicorn
        from app.config import HOST, PORT
        from app.main import app
    except ImportError as exc:
        print(f'Missing dependency: {exc}\nRun: {sys.executable} -m pip install -r requirements.txt')
        raise SystemExit(1)
    print(f'Open http://127.0.0.1:{PORT} in your browser. Keep this terminal open.')
    # Callback query strings may contain one-time Supabase authorization codes.
    uvicorn.run(app, host=HOST, port=PORT, access_log=False)

if __name__ == '__main__':
    main()
