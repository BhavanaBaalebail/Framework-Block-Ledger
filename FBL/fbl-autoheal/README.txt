FBL CPU+RAM Auto-Heal prototype

1. Review fbl.conf.
2. Add ONLY a test systemd service to approved_services.conf:
   fbl-demo|YES|YES|1
3. Run safe simulation:
   ./fbl_autoheal_controller.sh fbl-demo both
4. To enable actual restart, use a controlled test environment:
   DRY_RUN=0 ./fbl_autoheal_controller.sh fbl-demo both

Important:
- Do not add Kafka, Zookeeper, PostgreSQL, Docker, or critical NMS services until separately approved.
- Run as a user allowed to read metrics and manage the specific systemd service.
- This prototype verifies service ACTIVE state; production verification should also check application endpoints, sockets, logs, and recovery duration.
