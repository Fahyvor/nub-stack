from pathlib import Path

from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve

from api import views

ASSETS_DIR = Path(settings.BASE_DIR) / 'public' / 'assets'

urlpatterns = [
    path('api/', include('api.urls')),
    re_path(r'^api(?:/.*)?$', views.api_not_found),
    re_path(r'^assets/(?P<path>.*)$', serve, {'document_root': str(ASSETS_DIR)}),
    re_path(r'^.*$', views.spa),
]
