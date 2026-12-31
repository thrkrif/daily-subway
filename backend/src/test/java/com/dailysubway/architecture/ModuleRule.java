package com.dailysubway.architecture;

import com.tngtech.archunit.core.domain.Dependency;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import java.util.Map;
import java.util.Set;

/**
 * 모듈 참조 규칙(ARCHITECTURE 3.1). 모듈은 루트 바로 아래 패키지다.
 *
 * <ul>
 *   <li>표에 적힌 모듈만 참조한다. {@code common} 은 모두가 참조한다.
 *   <li>다른 모듈에서는 모듈 패키지에 바로 있는 클래스(공개 인터페이스)만 쓴다. 하위 패키지는 그 모듈 안에서만 쓴다.
 * </ul>
 */
final class ModuleRule extends ArchCondition<JavaClass> {

    /** ARCHITECTURE 3.1 의 "참조해도 되는 모듈" 열. */
    static final Map<String, Set<String>> ALLOWED = Map.of(
            "common", Set.of(),
            "member", Set.of(),
            "auth", Set.of("member"),
            "room", Set.of("member"),
            "chat", Set.of("member", "room"),
            "moderation", Set.of("member", "chat"));

    private static final String SHARED = "common";

    private final String root;

    ModuleRule(String root) {
        super("모듈 참조 규칙(ARCHITECTURE 3.1)을 지킨다");
        this.root = root;
    }

    @Override
    public void check(JavaClass origin, ConditionEvents events) {
        String from = moduleOf(origin);
        if (from == null) {
            return;
        }
        if (!ALLOWED.containsKey(from)) {
            events.add(SimpleConditionEvent.violated(origin, origin.getName() + ": 표에 없는 모듈 " + from));
            return;
        }
        for (Dependency dependency : origin.getDirectDependenciesFromSelf()) {
            JavaClass target = dependency.getTargetClass().getBaseComponentType();
            String to = moduleOf(target);
            if (to == null || to.equals(from) || to.equals(SHARED)) {
                continue;
            }
            if (!ALLOWED.get(from).contains(to)) {
                events.add(SimpleConditionEvent.violated(
                        dependency, from + " 은 " + to + " 를 참조할 수 없음: " + dependency.getDescription()));
            } else if (!target.getPackageName().equals(root + "." + to)) {
                events.add(SimpleConditionEvent.violated(
                        dependency, to + " 의 내부를 참조함: " + dependency.getDescription()));
            }
        }
    }

    /** 루트 바로 아래 패키지 이름. 루트에 있는 클래스와 바깥 클래스는 {@code null}. */
    private String moduleOf(JavaClass type) {
        String prefix = root + ".";
        if (!type.getPackageName().startsWith(prefix)) {
            return null;
        }
        return type.getPackageName().substring(prefix.length()).split("\\.")[0];
    }
}
