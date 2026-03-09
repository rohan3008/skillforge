package storage

import (
	"context"
	"fmt"
	"io"
	"net/url"
	"path/filepath"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/google/uuid"
)

type UploadService struct {
	client     *s3.Client
	bucket     string
	cdnBaseURL string
}

var allowedTypes = map[string]string{
	".jpg":  "image/jpeg",
	".jpeg": "image/jpeg",
	".png":  "image/png",
	".gif":  "image/gif",
	".webp": "image/webp",
	".pdf":  "application/pdf",
	".mp4":  "video/mp4",
}

const maxFileSize = 50 * 1024 * 1024 // 50MB

func NewUploadService(bucket, region, cdnBaseURL string) (*UploadService, error) {
	cfg, err := config.LoadDefaultConfig(context.Background(),
		config.WithRegion(region),
	)
	if err != nil {
		return nil, fmt.Errorf("failed to load AWS config: %w", err)
	}

	return &UploadService{
		client:     s3.NewFromConfig(cfg),
		bucket:     bucket,
		cdnBaseURL: cdnBaseURL,
	}, nil
}

func (s *UploadService) Upload(ctx context.Context, filename string, reader io.Reader, size int64) (*UploadResult, error) {
	if size > maxFileSize {
		return nil, fmt.Errorf("file too large: %d bytes (max %d)", size, maxFileSize)
	}

	ext := strings.ToLower(filepath.Ext(filename))
	contentType, ok := allowedTypes[ext]
	if !ok {
		return nil, fmt.Errorf("file type not allowed: %s", ext)
	}

	key := fmt.Sprintf("uploads/%s/%s%s",
		time.Now().Format("2006/01/02"),
		uuid.New().String(),
		ext,
	)

	_, err := s.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket:      aws.String(s.bucket),
		Key:         aws.String(key),
		Body:        reader,
		ContentType: aws.String(contentType),
		Metadata: map[string]string{
			"original-filename": url.PathEscape(filename),
		},
	})
	if err != nil {
		return nil, fmt.Errorf("failed to upload: %w", err)
	}

	cdnURL := fmt.Sprintf("%s/%s", strings.TrimRight(s.cdnBaseURL, "/"), key)

	return &UploadResult{
		Key:         key,
		URL:         cdnURL,
		ContentType: contentType,
		Size:        size,
	}, nil
}

func (s *UploadService) GeneratePresignedURL(ctx context.Context, key string, expiry time.Duration) (string, error) {
	presigner := s3.NewPresignClient(s.client)

	req, err := presigner.PresignGetObject(ctx, &s3.GetObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	}, s3.WithPresignExpires(expiry))
	if err != nil {
		return "", fmt.Errorf("failed to presign: %w", err)
	}

	return req.URL, nil
}

func (s *UploadService) Delete(ctx context.Context, key string) error {
	_, err := s.client.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	return err
}

type UploadResult struct {
	Key         string `json:"key"`
	URL         string `json:"url"`
	ContentType string `json:"content_type"`
	Size        int64  `json:"size"`
}
