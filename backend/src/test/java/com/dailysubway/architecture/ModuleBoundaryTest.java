package com.dailysubway.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static org.assertj.core.api.Assertions.assertThat;

import com.dailysubway.DailySubwayApplication;
import com.dailysubway.architecture.fixture.auth.UsesMember;
import com.dailysubway.architecture.fixture.auth.UsesMemberInternal;
import com.dailysubway.architecture.fixture.chat.UsesRoom;
import com.dailysubway.architecture.fixture.room.UsesChat;
import com.dailysubway.architecture.fixture.unknown.NotInTable;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.EvaluationResult;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ModuleBoundaryTest {

    private static final String ROOT = DailySubwayApplication.class.getPackageName();
    private static final String FIXTURE_ROOT = ModuleBoundaryTest.class.getPackageName() + ".fixture";

    @Test
    @DisplayName("실제 코드가 모듈 참조 규칙을 지킨다")
    void production() {
        JavaClasses production = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages(ROOT);

        classes().should(new ModuleRule(ROOT)).check(production);
    }

    @Test
    @DisplayName("표에 있는 모듈의 공개 인터페이스는 써도 된다")
    void allowed() {
        assertThat(evaluate(UsesMember.class).hasViolation()).isFalse();
        assertThat(evaluate(UsesRoom.class).hasViolation()).isFalse();
    }

    @Test
    @DisplayName("표에 없는 방향으로 참조하면 실패한다")
    void wrongDirection() {
        assertThat(evaluate(UsesChat.class).getFailureReport().toString()).contains("room 은 chat 를 참조할 수 없음");
    }

    @Test
    @DisplayName("다른 모듈의 하위 패키지를 참조하면 실패한다")
    void internalAccess() {
        assertThat(evaluate(UsesMemberInternal.class).getFailureReport().toString()).contains("member 의 내부를 참조함");
    }

    @Test
    @DisplayName("표에 없는 모듈을 만들면 실패한다")
    void unknownModule() {
        assertThat(evaluate(NotInTable.class).getFailureReport().toString()).contains("표에 없는 모듈 unknown");
    }

    private static EvaluationResult evaluate(Class<?> type) {
        return classes().should(new ModuleRule(FIXTURE_ROOT)).evaluate(new ClassFileImporter().importClasses(type));
    }
}
