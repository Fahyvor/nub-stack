from pathlib import Path

from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_safe
from django.views.static import serve

PUBLIC_DIR = Path(settings.BASE_DIR) / 'public'


@require_safe
def health(request):
    return JsonResponse({
        'status': 'online',
        'message': 'nub-stack backend is healthy',
        'server': 'Python + Django',
        'timestamp': timezone.now().isoformat(),
    })


@require_safe
def hello(request):
    return JsonResponse({
        'greeting': 'Hello from {{PROJECT_NAME}} API!',
    })


@require_safe
def api_not_found(request):
    return JsonResponse({'error': 'API route not found'}, status=404)


@require_safe
def spa(request):
    # Serve real files at the public root (favicon.ico, robots.txt, ...).
    # /assets is handled by the dedicated static route in config/urls.py.
    relative = request.path_info.lstrip('/')
    if relative:
        public_root = PUBLIC_DIR.resolve()
        candidate = (PUBLIC_DIR / relative).resolve()
        try:
            candidate.relative_to(public_root)
        except ValueError:
            return HttpResponse(status=404)
        if candidate.is_file():
            return serve(request, relative, document_root=str(PUBLIC_DIR))

    index = PUBLIC_DIR / 'index.html'
    if not index.is_file():
        return HttpResponse(
            'Frontend not built yet. Run `{{RUN}} build` first.',
            status=404,
        )
    return HttpResponse(
        index.read_text(encoding='utf-8'),
        content_type='text/html; charset=utf-8',
    )
