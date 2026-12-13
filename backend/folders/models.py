from django.conf import settings
from django.db import models
from django.db.models import F, Q

from common.models import UUIDTimeStampedModel


class Folder(UUIDTimeStampedModel):
    """Hierarchical user-owned folder for organizing files."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="folders",
        db_index=True,
    )
    parent = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="children",
    )
    name = models.CharField(max_length=120)

    class Meta:
        ordering = ["name"]
        indexes = [
            models.Index(fields=["owner", "parent", "name"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["owner", "parent", "name"],
                condition=Q(parent__isnull=False),
                name="uniq_folder_owner_parent_name",
            ),
            models.UniqueConstraint(
                fields=["owner", "name"],
                condition=Q(parent__isnull=True),
                name="uniq_root_folder_owner_name",
            ),
            models.CheckConstraint(
                condition=~Q(id=F("parent")),
                name="chk_folder_not_self_parent",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.owner_id})"

    def get_breadcrumbs(self) -> list[dict]:
        """Return ordered breadcrumb list from root down to this folder."""
        crumbs: list[dict] = []
        visited: set = set()
        current: Folder | None = self
        while current is not None and current.id not in visited:
            visited.add(current.id)
            crumbs.append({"id": str(current.id), "name": current.name})
            current = current.parent
        crumbs.reverse()
        return crumbs

    def get_descendant_ids(self) -> list:
        """Return all descendant folder IDs including self using iterative BFS."""
        all_ids = [self.id]
        frontier = [self.id]
        visited = {self.id}
        while frontier:
            child_ids = list(
                Folder.objects.filter(owner_id=self.owner_id, parent_id__in=frontier).values_list(
                    "id", flat=True
                )
            )
            next_frontier = [cid for cid in child_ids if cid not in visited]
            visited.update(next_frontier)
            all_ids.extend(next_frontier)
            frontier = next_frontier
        return all_ids
