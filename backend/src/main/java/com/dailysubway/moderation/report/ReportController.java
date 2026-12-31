package com.dailysubway.moderation.report;

import com.dailysubway.member.Members;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 신고(API 4장). */
@RestController
class ReportController {

    private final Reports reports;

    ReportController(Reports reports) {
        this.reports = reports;
    }

    @PostMapping("/api/v1/reports")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void report(Principal principal, @Valid @RequestBody ReportRequest request) {
        reports.report(Members.idOf(principal), request.messageId());
    }

    record ReportRequest(@NotNull Long messageId) {}
}
