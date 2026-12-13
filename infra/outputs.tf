
output "ec2_public_ip" {
  value = aws_instance.project_ec2.public_ip
}

output "ec2_public_dns" {
  value = aws_instance.project_ec2.public_dns
}

output "rds_endpoint" {
  value = aws_db_instance.project_db.endpoint
}

output "s3_bucket_name" {
  value = aws_s3_bucket.project_bucket.bucket
}
