from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("fashion_studio", "0006_remove_fashion_ai_models")]

    operations = [
        migrations.CreateModel(
            name="WardrobeItem",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("product_id", models.PositiveBigIntegerField(db_index=True)),
                ("color", models.CharField(blank=True, max_length=60)),
                ("note", models.CharField(blank=True, max_length=240)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.AddConstraint(
            model_name="wardrobeitem",
            constraint=models.UniqueConstraint(fields=("user_id", "product_id", "color"), name="fashion_wardrobe_unique_item"),
        ),
        migrations.CreateModel(
            name="OutfitBoard",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("name", models.CharField(max_length=120)),
                ("description", models.CharField(blank=True, max_length=500)),
                ("product_ids", models.JSONField(blank=True, default=list)),
                ("is_public", models.BooleanField(default=False)),
                ("share_token", models.UUIDField(blank=True, null=True, unique=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"ordering": ["-updated_at"]},
        ),
        migrations.CreateModel(
            name="OutfitTryOnJob",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("provider_run_id", models.CharField(max_length=120, unique=True)),
                ("product_ids", models.JSONField(default=list)),
                ("product_names", models.JSONField(default=list)),
                ("status", models.CharField(choices=[("pending", "Pending"), ("processing", "Processing"), ("done", "Done"), ("failed", "Failed")], default="pending", max_length=16)),
                ("result_urls", models.JSONField(blank=True, default=list)),
                ("error", models.TextField(blank=True)),
                ("credits_used", models.PositiveIntegerField(default=0)),
                ("provider_prediction_items", models.JSONField(blank=True, default=list)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="OutfitPlannerItem",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("product_id", models.PositiveBigIntegerField(db_index=True)),
                ("day", models.CharField(choices=[("Monday", "Monday"), ("Tuesday", "Tuesday"), ("Wednesday", "Wednesday"), ("Thursday", "Thursday"), ("Friday", "Friday"), ("Saturday", "Saturday"), ("Sunday", "Sunday")], max_length=12)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["day", "-created_at"]},
        ),
        migrations.AddConstraint(
            model_name="outfitplanneritem",
            constraint=models.UniqueConstraint(fields=("user_id", "product_id", "day"), name="fashion_planner_unique_piece_day"),
        ),
        migrations.CreateModel(
            name="CommunityLook",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("name", models.CharField(max_length=120)),
                ("occasion", models.CharField(blank=True, max_length=80)),
                ("product_ids", models.JSONField(default=list)),
                ("is_public", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="CommunityVote",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.PositiveBigIntegerField(db_index=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("look", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="votes", to="fashion_studio.communitylook")),
            ],
        ),
        migrations.AddConstraint(
            model_name="communityvote",
            constraint=models.UniqueConstraint(fields=("look", "user_id"), name="fashion_community_unique_vote"),
        ),
    ]
