package com.ems.controller;

import com.ems.entity.Employee;
import com.ems.repository.DepartmentRepository;
import com.ems.repository.EmployeeRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;

    public DashboardController(EmployeeRepository employeeRepository, DepartmentRepository departmentRepository) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
    }

    @GetMapping("/statistics")
    public Map<String, Object> getStatistics() {
        long total = employeeRepository.count();
        long active = employeeRepository.countByStatus(Employee.EmploymentStatus.ACTIVE);
        return Map.of(
            "totalEmployees", total,
            "activeEmployees", active,
            "inactiveEmployees", total - active,
            "totalDepartments", departmentRepository.count(),
            "averageSalary", employeeRepository.findAverageSalary()
        );
    }

    @GetMapping("/department-distribution")
    public List<Map<String, Object>> getDepartmentDistribution() {
        return departmentRepository.findAll().stream().map(d -> Map.<String, Object>of(
            "departmentName", d.getDepartmentName(),
            "count", employeeRepository.countByDepartmentId(d.getId())
        )).toList();
    }

    @GetMapping("/employee-status")
    public List<Map<String, Object>> getEmployeeStatus() {
        return List.of(
            Map.of("status", "ACTIVE", "count", employeeRepository.countByStatus(Employee.EmploymentStatus.ACTIVE)),
            Map.of("status", "ON_LEAVE", "count", employeeRepository.countByStatus(Employee.EmploymentStatus.ON_LEAVE)),
            Map.of("status", "INACTIVE", "count", employeeRepository.countByStatus(Employee.EmploymentStatus.INACTIVE))
        );
    }
}
