package com.ems.repository;

import com.ems.entity.Employee;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {
    Optional<Employee> findByEmailIgnoreCase(String email);
    List<Employee> findByDepartmentId(Long departmentId);
    long countByDepartmentId(Long departmentId);
    long countByStatus(Employee.EmploymentStatus status);

    @Query("SELECT COALESCE(AVG(e.salary), 0) FROM Employee e")
    Double findAverageSalary();

    @Query("""
        SELECT e FROM Employee e
        WHERE (:keyword IS NULL OR LOWER(e.firstName) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(e.lastName) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(e.email) LIKE LOWER(CONCAT('%', :keyword, '%')))
          AND (:departmentId IS NULL OR e.department.id = :departmentId)
          AND (:designation IS NULL OR e.designation = :designation)
          AND (:status IS NULL OR e.status = :status)
        """)
    Page<Employee> searchAndFilter(
        @Param("keyword") String keyword,
        @Param("departmentId") Long departmentId,
        @Param("designation") String designation,
        @Param("status") Employee.EmploymentStatus status,
        Pageable pageable
    );
}
