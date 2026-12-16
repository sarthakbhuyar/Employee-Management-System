package com.ems.controller;

import com.ems.entity.Department;
import com.ems.entity.Employee;
import com.ems.exception.ResourceNotFoundException;
import com.ems.repository.DepartmentRepository;
import com.ems.repository.EmployeeRepository;
import com.ems.repository.UserRepository;
import jakarta.transaction.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/employees")
public class EmployeeController {
    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;

    public EmployeeController(
        EmployeeRepository employeeRepository,
        DepartmentRepository departmentRepository,
        UserRepository userRepository
    ) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> listEmployees(
        @RequestParam(defaultValue = "1") int page,
        @RequestParam(defaultValue = "8") int size,
        @RequestParam(required = false) String keyword,
        @RequestParam(required = false) Long departmentId,
        @RequestParam(required = false) String designation,
        @RequestParam(required = false) Employee.EmploymentStatus status
    ) {
        Page<Employee> result = employeeRepository.searchAndFilter(
            keyword != null && !keyword.isBlank() ? keyword.trim() : null,
            departmentId != null && departmentId > 0 ? departmentId : null,
            designation != null && !designation.isBlank() ? designation.trim() : null,
            status,
            PageRequest.of(Math.max(0, page - 1), Math.min(50, Math.max(1, size)), Sort.by("id").descending())
        );

        return ResponseEntity.ok(Map.of(
            "items", result.getContent(),
            "total", result.getTotalElements(),
            "page", page,
            "size", size,
            "totalPages", Math.max(1, result.getTotalPages())
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Employee> getById(@PathVariable Long id) {
        Employee emp = employeeRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + id));
        return ResponseEntity.ok(emp);
    }

    @GetMapping("/department/{departmentId}")
    public ResponseEntity<List<Employee>> getByDepartment(@PathVariable Long departmentId) {
        return ResponseEntity.ok(employeeRepository.findByDepartmentId(departmentId));
    }

    @PostMapping
    public ResponseEntity<Employee> createEmployee(@RequestBody Map<String, Object> body) {
        Long deptId = Long.valueOf(String.valueOf(body.get("department_id")));
        Department dept = departmentRepository.findById(deptId)
            .orElseThrow(() -> new ResourceNotFoundException("Department not found: " + deptId));

        Employee emp = new Employee();
        emp.setFirstName(String.valueOf(body.get("first_name")));
        emp.setLastName(String.valueOf(body.get("last_name")));
        emp.setEmail(String.valueOf(body.get("email")).toLowerCase());
        emp.setPhone(String.valueOf(body.get("phone")));
        emp.setGender(String.valueOf(body.get("gender")));
        emp.setDateOfBirth(LocalDate.parse(String.valueOf(body.get("date_of_birth"))));
        emp.setAddress(String.valueOf(body.get("address")));
        emp.setDepartment(dept);
        emp.setDesignation(String.valueOf(body.get("designation")));
        emp.setJoiningDate(LocalDate.parse(String.valueOf(body.get("joining_date"))));
        emp.setSalary(new BigDecimal(String.valueOf(body.get("salary"))));
        emp.setStatus(Employee.EmploymentStatus.valueOf(String.valueOf(body.getOrDefault("status", "ACTIVE"))));

        return ResponseEntity.status(HttpStatus.CREATED).body(employeeRepository.save(emp));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Map<String, String>> deleteEmployee(@PathVariable Long id) {
        Employee emp = employeeRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + id));
        userRepository.deleteByEmployeeId(id);
        employeeRepository.delete(emp);
        return ResponseEntity.ok(Map.of("message", "Employee deleted successfully."));
    }
}
