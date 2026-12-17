from django.contrib import admin

from . import models

for model in [models.ServicePackage, models.ServiceRequest, models.Expert, models.Consultation,
              models.LearningCategory, models.Article, models.SavedArticle, models.Loan, models.Notification,
              models.ChatSession, models.ChatMessage, models.AppSettings, models.Farm, models.SprayProduct,
              models.Campaign, models.TripGroup, models.TripInterest, models.FarmReport]:
    admin.site.register(model)
