from django.contrib import admin

from .models import FileItem


@admin.register(FileItem)
class FileItemAdmin(admin.ModelAdmin):
    list_display = ("original_name", "owner", "folder", "category", "size_bytes", "created_at")
    list_filter = ("category", "created_at")
    search_fields = ("original_name", "owner__email")
